-- Server hardening found by the attacker tests in scripts/migration-test.mjs. Safe to run twice.
--
--   0. Sample pages are created by this migration (section 6), not by browsers. Anon can no longer insert a page
--      without an edit_token_hash, even for a sample id, so nobody can squat a sample id.
--   1. Sample (seed) pages are a fixed allowlist, hs_is_sample(). seed_page_views and seed_guestbook_entries only
--      touch those five ids. Before this, anyone could call them for ANY page that had no edit token, including pages
--      made by direct insert with a null hash.
--   2. Inserting a homestead as anon now needs a valid edit_token_hash, only the
--      content columns are insertable, created_at is the server clock, jsonb shape and size are capped, and claims
--      are rate limited per neighbourhood. Before this anon could insert any column, including a null hash,
--      a future created_at, and a megabyte of blocks.
--   3. increment_page_views is limited per page (60 per 10 minutes, 2000 per 24 hours). Over the limit it returns the
--      current count without adding. A determined flooder can still add up to 2000 a day per page: counters are
--      vanity numbers, not a trusted metric.
--   4. rotate_edit_token(hid, old_token, new_hash): the holder of the current key swaps in a new hash. The old key
--      stops working at once.
--   5. update_homestead also enforces the jsonb shape (blocks is an array, theme is an object).

-- 1 ------------------------------------------------------------------------------------------------------------
create or replace function public.hs_is_sample(hid uuid)
returns boolean
language sql
immutable
set search_path = public
as $$
  select hid in (
    '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000005');
$$;

create or replace function public.seed_page_views(hid uuid, n bigint)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.page_views (homestead_id, count)
  select h.id, least(greatest(n, 0), 10000)
    from public.homesteads h
   where h.id = hid and h.edit_token_hash is null and public.hs_is_sample(h.id)
  on conflict (homestead_id) do nothing;
$$;
revoke all on function public.seed_page_views(uuid, bigint) from public;
grant execute on function public.seed_page_views(uuid, bigint) to anon, authenticated;

create or replace function public.guestbook_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  reason text;
  recent_10m int;
  recent_24h int;
  seeding boolean;
begin
  seeding := coalesce(current_setting('homestead.seeding', true), '') = 'on'
    and public.hs_is_sample(new.homestead_id)
    and exists (select 1 from public.homesteads h where h.id = new.homestead_id and h.edit_token_hash is null);
  new.seen := false; new.hidden := false; new.pinned := false; new.reply := null; new.replied_at := null;
  if seeding then
    new.created_at := coalesce(new.created_at, now());
    return new;
  end if;
  new.created_at := now();
  reason := public.hs_spam_reason(new.message);
  if reason is not null then
    raise exception 'guestbook entry rejected: %', reason using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtext('guestbook:' || new.homestead_id::text));
  delete from public.guestbook_rate_events
   where homestead_id = new.homestead_id and at < clock_timestamp() - interval '24 hours';
  select count(*) filter (where at > clock_timestamp() - interval '10 minutes'), count(*)
    into recent_10m, recent_24h
    from public.guestbook_rate_events where homestead_id = new.homestead_id;
  if recent_10m >= 10 or recent_24h >= 100 then
    raise exception 'this guestbook is getting a lot of signatures, try again later' using errcode = '53400';
  end if;
  insert into public.guestbook_rate_events (homestead_id) values (new.homestead_id);
  return new;
end;
$$;
revoke all on function public.guestbook_guard() from public, anon, authenticated;

create or replace function public.seed_guestbook_entries(entries jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) > 100 then
    raise exception 'bad seed payload' using errcode = '22023';
  end if;
  perform set_config('homestead.seeding', 'on', true);
  insert into public.guestbook_entries (id, homestead_id, author_name, message, created_at)
  select (e->>'id')::uuid, (e->>'homestead_id')::uuid, left(e->>'author_name', 50), left(e->>'message', 500),
         least((e->>'created_at')::timestamptz, now())
    from jsonb_array_elements(entries) e
   where public.hs_is_sample((e->>'homestead_id')::uuid)
     and exists (select 1 from public.homesteads h where h.id = (e->>'homestead_id')::uuid and h.edit_token_hash is null)
     and not exists (select 1 from public.guestbook_entries g where g.homestead_id = (e->>'homestead_id')::uuid)
  on conflict (id) do nothing;
  perform set_config('homestead.seeding', 'off', true);
end;
$$;
revoke all on function public.seed_guestbook_entries(jsonb) from public;
grant execute on function public.seed_guestbook_entries(jsonb) to anon, authenticated;

-- 2 ------------------------------------------------------------------------------------------------------------
alter table public.homesteads drop constraint if exists homesteads_shape;
-- NOT VALID: new and updated rows are checked at once, existing rows are checked by the block below. One old
-- oversized row must not abort the whole migration.
alter table public.homesteads add constraint homesteads_shape check (
  jsonb_typeof(blocks) = 'array' and jsonb_typeof(theme) = 'object'
  and octet_length(blocks::text) <= 500000 and octet_length(theme::text) <= 20000) not valid;
do $$
begin
  alter table public.homesteads validate constraint homesteads_shape;
exception when check_violation then
  raise warning 'homesteads_shape: some existing pages break the shape or size cap. New writes are checked, old rows are not. Find them with: select id from homesteads where jsonb_typeof(blocks) <> ''array'' or octet_length(blocks::text) > 500000 or jsonb_typeof(theme) <> ''object'' or octet_length(theme::text) > 20000';
end $$;

revoke insert on public.homesteads from anon, authenticated;
grant insert (id, neighbourhood_slug, name, title, theme, blocks, published, created_at, edit_token_hash)
  on public.homesteads to anon, authenticated;

drop policy if exists "claim an address" on public.homesteads;
create policy "claim an address" on public.homesteads for insert
  with check (edit_token_hash is not null);

create or replace function public.homesteads_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.created_at := now();
  perform public.hs_rate_check('claim:' || new.neighbourhood_slug, 'claim', 30, 300);
  return new;
end;
$$;
revoke all on function public.homesteads_guard() from public, anon, authenticated;
drop trigger if exists homesteads_guard on public.homesteads;
create trigger homesteads_guard before insert on public.homesteads
  for each row execute function public.homesteads_guard();

-- 3 ------------------------------------------------------------------------------------------------------------
create or replace function public.increment_page_views(hid uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare n bigint;
begin
  if not exists (select 1 from public.homesteads h where h.id = hid) then
    raise exception 'that page does not exist' using errcode = '22023';
  end if;
  begin
    perform public.hs_rate_check(hid::text, 'view', 60, 2000);
  exception when sqlstate '53400' then
    return coalesce((select pv.count from public.page_views pv where pv.homestead_id = hid), 0);
  end;
  insert into public.page_views (homestead_id, count) values (hid, 1)
  on conflict (homestead_id) do update set count = public.page_views.count + 1
  returning count into n;
  return n;
end;
$$;
revoke all on function public.increment_page_views(uuid) from public;
grant execute on function public.increment_page_views(uuid) to anon, authenticated;

-- 4 ------------------------------------------------------------------------------------------------------------
create or replace function public.rotate_edit_token(hid uuid, old_token text, new_hash text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hs_token_matches(hid, old_token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  if new_hash is null or new_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'the new key is not valid' using errcode = '22023';
  end if;
  update public.homesteads set edit_token_hash = new_hash where id = hid;
end;
$$;
revoke all on function public.rotate_edit_token(uuid, text, text) from public;
grant execute on function public.rotate_edit_token(uuid, text, text) to anon, authenticated;

-- 5 ------------------------------------------------------------------------------------------------------------
create or replace function public.update_homestead(
  hid uuid, token text, p_title text, p_theme jsonb, p_blocks jsonb, p_published boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  if jsonb_typeof(p_blocks) is distinct from 'array' or jsonb_typeof(p_theme) is distinct from 'object' then
    raise exception 'page has the wrong shape' using errcode = '22023';
  end if;
  if octet_length(p_blocks::text) > 500000 or octet_length(p_theme::text) > 20000 then
    raise exception 'page is too large' using errcode = '54000';
  end if;
  update public.homesteads
     set title = p_title, theme = p_theme, blocks = p_blocks, published = p_published
   where id = hid;
end;
$$;
revoke all on function public.update_homestead(uuid, text, text, jsonb, jsonb, boolean) from public;
grant execute on function public.update_homestead(uuid, text, text, jsonb, jsonb, boolean) to anon, authenticated;

-- 6 ------------------------------------------------------------------------------------------------------------
-- The five sample pages are created here, by the migration owner, so no browser has to insert a token-less page.
-- Content comes from src/data/seeds.ts (generated by scripts/gen-sample-seed.mjs; src/data/seedSql.test.ts checks
-- that this section still matches). Dates are fixed when the migration is generated. The sample pages are placeholders.
-- If a sample id is already present WITHOUT a key (an older client seeded it, or someone squatted it before this
-- migration), its content is reset to the sample. A sample id that has a key is never touched.
alter table public.homesteads disable trigger homesteads_guard;
insert into public.homesteads (id, neighbourhood_slug, name, title, theme, blocks, published, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'siliconvalley', 'nullpointer', 'Priya''s Null Pointer Lab', $j${"pattern":"grid","fontPair":"typewriter","accent":0}$j$::jsonb, $j$[{"id":"s1-1","type":"header","title":"nullpointer.lab","subtitle":"Small tools, strong opinions, zero dependencies (almost)."},{"id":"s1-2","type":"construction","message":"v2 of the build log is under construction"},{"id":"s1-3","type":"text","body":"Hi, I'm Priya. I build tiny command line tools in the evenings and write down what broke.\n\nCurrently: a 200-line static site generator, a Game Boy emulator that boots exactly one ROM, and a tea timer that has opinions."},{"id":"s1-4","type":"linklist","heading":"Projects","links":[{"label":"More builders in Silicon Valley","url":"https://homesteadd.vercel.app/explore?hood=siliconvalley"},{"label":"Next door: The Static Hearts","url":"https://homesteadd.vercel.app/sunsetstrip/the-static-hearts"},{"label":"Claim an address for your own project","url":"https://homesteadd.vercel.app/new"}]},{"id":"s1-5","type":"divider","style":"zigzag"},{"id":"s1-5a","type":"nowplaying","label":"Now compiling to","text":"Boards of Canada - Roygbiv"},{"id":"s1-5b","type":"quote","heading":"Quote of the day","quotes":["Make it work, make it right, make it fast.","Delete code, not features.","Naming things is the whole job."]},{"id":"s1-6","type":"stamps","stamps":["floppy","star","bolt","house"]},{"id":"s1-7","type":"guestbook","heading":"Leave a bug report (or a hello)"},{"id":"s1-8","type":"counter","label":"Compiled for visitor"},{"id":"s1-9","type":"webring"}]$j$::jsonb, true, '2026-11-24T06:26:47.349Z'),
  ('00000000-0000-4000-8000-000000000002', 'soho', 'lenses-by-mara', 'Lenses by Mara', $j${"pattern":"plain","fontPair":"zine","accent":0}$j$::jsonb, $j$[{"id":"s2-1","type":"header","title":"Lenses by Mara","subtitle":"Street photography, shot on a 1987 film camera and an unreasonable amount of patience."},{"id":"s2-2","type":"image","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Soggy_Brolly_%28255068043%29.jpeg/960px-Soggy_Brolly_%28255068043%29.jpeg","alt":"A rain-soaked umbrella hanging on a railing beside a wet walkway","caption":"Left to dry, 6:12pm, Tuesday"},{"id":"s2-2a","type":"mood","mood":"Out walking","status":"Back with the contact sheet on Friday."},{"id":"s2-3","type":"text","body":"I walk the same eight blocks every week and every week they look different. This page is my contact sheet: unedited, a little crooked, honest."},{"id":"s2-4","type":"gallery","images":[{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Nob_Hill_Fire_Escape_2014.jpg/960px-Nob_Hill_Fire_Escape_2014.jpg","alt":"A fire escape and its shadow on a brick wall"},{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Reading_newspaper_in_a_caf%C3%A9_%28Unsplash%29.jpg/960px-Reading_newspaper_in_a_caf%C3%A9_%28Unsplash%29.jpg","alt":"A regular reading the newspaper in the corner café"},{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Pigeons_on_wires_%282023-07-24%29_E911a_40.jpg/960px-Pigeons_on_wires_%282023-07-24%29_E911a_40.jpg","alt":"A pigeon on a wire"},{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/DFC_0505_Neon-lit_city_street_at_night_reflected_in_a_rain_puddle_colorful_signs_and_lights_mirrored_on_the_wet_pavement.jpg/960px-DFC_0505_Neon-lit_city_street_at_night_reflected_in_a_rain_puddle_colorful_signs_and_lights_mirrored_on_the_wet_pavement.jpg","alt":"Neon signs reflected in a puddle"}]},{"id":"s2-5","type":"divider","style":"rainbow"},{"id":"s2-6","type":"guestbook","heading":"Tell me what you saw"},{"id":"s2-7","type":"counter","label":"Exposure number"},{"id":"s2-8","type":"webring"}]$j$::jsonb, true, '2026-12-01T06:26:47.350Z'),
  ('00000000-0000-4000-8000-000000000003', 'sunsetstrip', 'the-static-hearts', 'The Static Hearts', $j${"pattern":"starfield","fontPair":"press","accent":0}$j$::jsonb, $j$[{"id":"s3-1","type":"header","title":"THE STATIC HEARTS","subtitle":"Loud guitars. Small venues. Est. in a garage that smells like pizza."},{"id":"s3-2","type":"text","body":"Four friends, three chords and a drummer who refuses to stop. Playing every second Friday at The Rusty Bell.\n\nNew EP \"Dial Tone Summer\" drops when we find the cassette duplicator."},{"id":"s3-3","type":"linklist","heading":"Gigs and tapes","links":[{"label":"Find more bands in Sunset Strip","url":"https://homesteadd.vercel.app/explore?hood=sunsetstrip"},{"label":"Next door: Lenses by Mara","url":"https://homesteadd.vercel.app/soho/lenses-by-mara"},{"label":"Claim an address for your own band","url":"https://homesteadd.vercel.app/new"}]},{"id":"s3-4","type":"stamps","stamps":["music","heart","star","bolt","skull"]},{"id":"s3-5","type":"guestbook","heading":"Sign the setlist"},{"id":"s3-6","type":"counter","label":"Tickets torn"},{"id":"s3-7","type":"webring"}]$j$::jsonb, true, '2026-12-06T06:26:47.350Z'),
  ('00000000-0000-4000-8000-000000000004', 'heartland', 'nana-june', 'Nana June''s Kitchen', $j${"pattern":"tiles","fontPair":"zine","accent":0}$j$::jsonb, $j$[{"id":"s4-1","type":"header","title":"Nana June's Kitchen","subtitle":"Recipes my grandmother never wrote down, written down."},{"id":"s4-2","type":"image","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Apple_pie.jpg/960px-Apple_pie.jpg","alt":"A golden pie cooling on a windowsill","caption":"Sunday pie. Always Sunday pie."},{"id":"s4-3","type":"text","body":"Brown butter apple pie\n\nYou need six tart apples, a stick of butter, a cup of patience and a pinch of salt. Brown the butter until it smells like toast. Toss the sliced apples in it with half a cup of sugar and a spoon of cinnamon. Pile into a crust, cover, and bake at 400 degrees for 45 minutes.\n\nLet it cool. This is the hard part."},{"id":"s4-4","type":"divider","style":"dots"},{"id":"s4-5","type":"stamps","stamps":["house","heart","leaf","sun","coffee"]},{"id":"s4-6","type":"guestbook","heading":"Leave a note on the fridge"},{"id":"s4-7","type":"counter","label":"Pies served"},{"id":"s4-8","type":"webring"}]$j$::jsonb, true, '2026-12-10T06:26:47.350Z'),
  ('00000000-0000-4000-8000-000000000005', 'enchantedforest', 'fern-and-flame', 'Fern & Flame: a Dragon Fan Page', $j${"pattern":"clouds","fontPair":"press","accent":1}$j$::jsonb, $j$[{"id":"s5-1","type":"header","title":"Fern & Flame","subtitle":"A fan page for every dragon who ever guarded a library."},{"id":"s5-2","type":"construction","message":"The Hoard Room is still being dug"},{"id":"s5-3","type":"text","body":"Welcome, traveller! I collect dragon stories: the grumpy ones, the shy ones, the ones who just want a quiet cave and good tea.\n\nMy rule: no dragon is ever the villain without a good reason."},{"id":"s5-4","type":"gallery","images":[{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Coming_home_iii_-_Flickr_-_hannes-flo.jpg/960px-Coming_home_iii_-_Flickr_-_hannes-flo.jpg","alt":"Misty forest path at dawn"},{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Moss-covered_stone.jpg/960px-Moss-covered_stone.jpg","alt":"Moss-covered stones in green light"}]},{"id":"s5-5","type":"linklist","heading":"Where the dragons live","links":[{"label":"Nana June's Kitchen (cosy cave snacks)","url":"https://homesteadd.vercel.app/heartland/nana-june"},{"label":"More homes in the Enchanted Forest","url":"https://homesteadd.vercel.app/explore?hood=enchantedforest"}]},{"id":"s5-6","type":"stamps","stamps":["flame","leaf","star","moon"]},{"id":"s5-7","type":"guestbook","heading":"Sign the hoard ledger"},{"id":"s5-8","type":"counter","label":"Adventurers passed"},{"id":"s5-9","type":"webring"}]$j$::jsonb, true, '2026-12-13T06:26:47.350Z')
on conflict (id) do update
  set neighbourhood_slug = excluded.neighbourhood_slug, name = excluded.name, title = excluded.title,
      theme = excluded.theme, blocks = excluded.blocks, published = true, created_at = excluded.created_at
  where public.homesteads.edit_token_hash is null;
alter table public.homesteads enable trigger homesteads_guard;

select public.seed_guestbook_entries($j$[{"id":"10000000-0000-4000-8000-000000000001","homestead_id":"00000000-0000-4000-8000-000000000001","author_name":"Dev from the old IRC","message":"steep saved my morning. Please add a 4-minute oolong preset.","created_at":"2026-12-14T00:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000002","homestead_id":"00000000-0000-4000-8000-000000000001","author_name":"Tomás","message":"The Game Boy emulator booted Tetris for a full second. I am proud of you.","created_at":"2026-12-15T00:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000003","homestead_id":"00000000-0000-4000-8000-000000000001","author_name":"anon_ferret","message":"No dependencies, you say. Check your node_modules. I dare you.","created_at":"2026-12-15T05:31:47.350Z"},{"id":"10000000-0000-4000-8000-000000000004","homestead_id":"00000000-0000-4000-8000-000000000002","author_name":"Jo","message":"The pigeons on the wire made me stop and stare at the actual sky today. Thank you.","created_at":"2026-12-13T04:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000005","homestead_id":"00000000-0000-4000-8000-000000000002","author_name":"Albert K.","message":"Is that the corner by the laundromat? It is gorgeous in the rain.","created_at":"2026-12-14T18:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000006","homestead_id":"00000000-0000-4000-8000-000000000003","author_name":"Wren","message":"Saw you at the Rusty Bell. The drummer is a legend. Please never stop.","created_at":"2026-12-13T14:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000007","homestead_id":"00000000-0000-4000-8000-000000000003","author_name":"Big Dale","message":"Tape arrived. Side B is unreasonably good.","created_at":"2026-12-14T22:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000008","homestead_id":"00000000-0000-4000-8000-000000000003","author_name":"Marguerite","message":"Play \"Dial Tone\" next time! My cat loves it.","created_at":"2026-12-15T04:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000009","homestead_id":"00000000-0000-4000-8000-000000000004","author_name":"Cousin Ray","message":"Made the pie. The butter trick works. Grandma would be proud.","created_at":"2026-12-14T10:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000010","homestead_id":"00000000-0000-4000-8000-000000000004","author_name":"Dolores","message":"I cried a little at the word patience. Thank you for writing this down.","created_at":"2026-12-15T03:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000011","homestead_id":"00000000-0000-4000-8000-000000000005","author_name":"Sir Bramble","message":"Finally, a page where the dragon gets to be the hero. Huzzah!","created_at":"2026-12-14T15:26:47.350Z"},{"id":"10000000-0000-4000-8000-000000000012","homestead_id":"00000000-0000-4000-8000-000000000005","author_name":"Lumi","message":"The Hoard Room better have a reading nook.","created_at":"2026-12-15T04:56:47.350Z"}]$j$::jsonb);
select public.seed_page_views('00000000-0000-4000-8000-000000000001', 1337);
select public.seed_page_views('00000000-0000-4000-8000-000000000002', 842);
select public.seed_page_views('00000000-0000-4000-8000-000000000003', 2104);
select public.seed_page_views('00000000-0000-4000-8000-000000000004', 516);
select public.seed_page_views('00000000-0000-4000-8000-000000000005', 273);

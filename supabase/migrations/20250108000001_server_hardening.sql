-- Server hardening found by the attacker tests in scripts/migration-test.mjs. Safe to run twice.
--
--   1. Sample (seed) pages are a fixed allowlist, hs_is_sample(). seed_page_views and seed_guestbook_entries only
--      touch those five ids. Before this, anyone could call them for ANY page that had no edit token, including pages
--      made by direct insert with a null hash.
--   2. Inserting a homestead as anon now needs a valid edit_token_hash (unless the id is a sample page), only the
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
alter table public.homesteads add constraint homesteads_shape check (
  jsonb_typeof(blocks) = 'array' and jsonb_typeof(theme) = 'object'
  and octet_length(blocks::text) <= 500000 and octet_length(theme::text) <= 20000);

revoke insert on public.homesteads from anon, authenticated;
grant insert (id, neighbourhood_slug, name, title, theme, blocks, published, created_at, edit_token_hash)
  on public.homesteads to anon, authenticated;

drop policy if exists "claim an address" on public.homesteads;
create policy "claim an address" on public.homesteads for insert
  with check (edit_token_hash is not null or public.hs_is_sample(id));

create or replace function public.homesteads_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.hs_is_sample(new.id) then
    return new; -- sample pages keep their seed dates; they are token-less and read-only
  end if;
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

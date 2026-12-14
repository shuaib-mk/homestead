-- Follow-up to 20250106000001. Safe to run twice.
--
--   1. The guestbook insert grant no longer allows id or created_at, which broke client-side seeding of the sample
--      guestbook. seed_guestbook_entries is a security-definer seeding path (like seed_page_views): it only writes
--      entries for pages that have no owner token and no entries yet. It keeps the seed ids and dates and skips the
--      visitor quota, through a transaction-local setting that guestbook_guard honours only for token-less pages.
--      Visitors still cannot choose id or created_at: the column grant is unchanged.
--   2. set_bulletin checks "published" after the clear branch, so an owner can always remove a note.

-- 1 ------------------------------------------------------------------------------------------------------------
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
   where exists (select 1 from public.homesteads h where h.id = (e->>'homestead_id')::uuid and h.edit_token_hash is null)
     and not exists (select 1 from public.guestbook_entries g where g.homestead_id = (e->>'homestead_id')::uuid)
  on conflict (id) do nothing;
  perform set_config('homestead.seeding', 'off', true);
end;
$$;
revoke all on function public.seed_guestbook_entries(jsonb) from public;
grant execute on function public.seed_guestbook_entries(jsonb) to anon, authenticated;

-- 2 ------------------------------------------------------------------------------------------------------------
create or replace function public.set_bulletin(hid uuid, token text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare slug text; is_pub boolean; txt text := btrim(coalesce(p_note, ''));
begin
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  select neighbourhood_slug, published into slug, is_pub from public.homesteads where id = hid;
  if txt = '' then
    delete from public.neighbourhood_bulletins where neighbourhood_slug = slug;
    return;
  end if;
  if not is_pub then
    raise exception 'publish your page before pinning a bulletin' using errcode = '42501';
  end if;
  if char_length(txt) > 140 then
    raise exception 'note is too long' using errcode = '54000';
  end if;
  if public.hs_spam_reason(txt) is not null then
    raise exception 'bulletin rejected: looks like spam' using errcode = '23514';
  end if;
  perform public.hs_rate_check(slug, 'bulletin', 3, 20);
  insert into public.neighbourhood_bulletins (neighbourhood_slug, note, homestead_id) values (slug, txt, hid)
  on conflict (neighbourhood_slug) do update set note = excluded.note, homestead_id = excluded.homestead_id, updated_at = now();
end;
$$;
grant execute on function public.set_bulletin(uuid, text, text) to anon, authenticated;

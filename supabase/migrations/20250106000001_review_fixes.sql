-- Review fixes for the anonymous surfaces added in 20250103..20250105. Safe to run twice.
--
--   1. check_edit_token no longer has a quota. The token is 256 random bits, so guessing is not feasible and the
--      quota protected nothing; it only let anyone with a (public) page id lock the owner out of key restore.
--   2. Guestbook inserts no longer accept id or created_at from the client. created_at is always the server clock,
--      so a future-dated entry cannot sit above honest ones, and the saved copy's <time> cannot be chosen by a visitor.
--   3. The rate limiters take a transaction-level advisory lock per scope before counting, so parallel calls cannot
--      all see the old count and slip past the quota.
--   4. set_bulletin requires the calling page to be published. Claiming is still free and anonymous, so this only adds
--      the cost of making a page; it does not make the bulletin trustworthy.
--   5. community_stats uses grouped aggregates (one pass per table) instead of correlated subqueries per page.

-- 1 ------------------------------------------------------------------------------------------------------------
create or replace function public.check_edit_token(hid uuid, token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.hs_token_matches(hid, token);
$$;
revoke all on function public.check_edit_token(uuid, text) from public;
grant execute on function public.check_edit_token(uuid, text) to anon, authenticated;

-- 2 ------------------------------------------------------------------------------------------------------------
revoke insert on public.guestbook_entries from anon, authenticated;
grant insert (homestead_id, author_name, message) on public.guestbook_entries to anon, authenticated;

-- 2 and 3 ------------------------------------------------------------------------------------------------------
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
begin
  new.seen := false; new.hidden := false; new.pinned := false; new.reply := null; new.replied_at := null;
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

-- 3 ------------------------------------------------------------------------------------------------------------
create or replace function public.hs_rate_check(p_scope text, p_kind text, max_10m int, max_24h int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r10 int; r24 int;
begin
  perform pg_advisory_xact_lock(hashtext(p_kind || ':' || p_scope));
  delete from public.community_rate_events
   where scope = p_scope and kind = p_kind and at < clock_timestamp() - interval '24 hours';
  select count(*) filter (where at > clock_timestamp() - interval '10 minutes'), count(*)
    into r10, r24 from public.community_rate_events where scope = p_scope and kind = p_kind;
  if r10 >= max_10m or r24 >= max_24h then
    raise exception 'too many requests here right now, try again later' using errcode = '53400';
  end if;
  insert into public.community_rate_events (scope, kind) values (p_scope, p_kind);
end;
$$;
revoke all on function public.hs_rate_check(text, text, int, int) from public, anon, authenticated;

-- 4 ------------------------------------------------------------------------------------------------------------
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
  if not is_pub then
    raise exception 'publish your page before pinning a bulletin' using errcode = '42501';
  end if;
  if txt = '' then
    delete from public.neighbourhood_bulletins where neighbourhood_slug = slug;
    return;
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

-- 5 ------------------------------------------------------------------------------------------------------------
create or replace function public.community_stats()
returns table (homestead_id uuid, views bigint, entries bigint, stamps bigint)
language sql
stable
security definer
set search_path = public
as $$
  select h.id,
         coalesce(pv.count, 0)::bigint,
         coalesce(g.n, 0),
         coalesce(s.n, 0)
    from public.homesteads h
    left join public.page_views pv on pv.homestead_id = h.id
    left join (select homestead_id, count(*) n from public.guestbook_entries where not hidden group by homestead_id) g
           on g.homestead_id = h.id
    left join (select homestead_id, count(*) n from public.page_stamps group by homestead_id) s
           on s.homestead_id = h.id
   where h.published;
$$;
grant execute on function public.community_stats() to anon, authenticated;

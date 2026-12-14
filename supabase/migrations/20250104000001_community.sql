-- Community features: owner guestbook moderation and replies, entry reactions, guest passport stamps,
-- neighbourhood bulletin board and public stats for the Explore leaderboards.
--
-- Security model (same as 20250102000000_owner_edit_token.sql):
--   * Owner actions (seen, hide, pin, reply, bulletin) are security-definer functions that check the edit token.
--   * Anonymous visitor writes (reactions, passport stamps) have no direct table access. They go through
--     security-definer functions that validate input, run the spam check and apply a per-scope rate limit.
--   * Rate limits are per homestead (or per neighbourhood for bulletins), not per person: visitors are anonymous.
--     Trade-off: a flooder can use up a page's quota for a while. Real per-visitor limits need sign-in or an edge function.

-- ---------------------------------------------------------------- guestbook moderation columns
alter table public.guestbook_entries
  add column if not exists seen boolean not null default false,
  add column if not exists hidden boolean not null default false,
  add column if not exists pinned boolean not null default false,
  add column if not exists reply text check (reply is null or char_length(reply) <= 500),
  add column if not exists replied_at timestamptz;

-- Visitors can only supply the content columns; moderation columns are owner-only.
revoke insert on public.guestbook_entries from anon, authenticated;
grant insert (id, homestead_id, author_name, message, created_at) on public.guestbook_entries to anon, authenticated;

-- Hidden entries are not readable by the public. The owner reads them through list_guestbook_owner().
drop policy if exists "read guestbook" on public.guestbook_entries;
create policy "read guestbook" on public.guestbook_entries for select using (not hidden);

-- Belt and braces: even if the column grants were loosened, a new entry always starts clean.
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
  reason := public.hs_spam_reason(new.message);
  if reason is not null then
    raise exception 'guestbook entry rejected: %', reason using errcode = '23514';
  end if;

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

-- ---------------------------------------------------------------- shared helpers
create table if not exists public.community_rate_events (
  scope text not null,
  kind text not null,
  at timestamptz not null default clock_timestamp()
);
create index if not exists community_rate_events_idx on public.community_rate_events (scope, kind, at desc);
alter table public.community_rate_events enable row level security;
revoke all on public.community_rate_events from anon, authenticated;

-- Raises when `scope`/`kind` has used its quota; otherwise records one event. Prunes events older than 24 hours.
create or replace function public.hs_rate_check(p_scope text, p_kind text, max_10m int, max_24h int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r10 int; r24 int;
begin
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

create or replace function public.hs_valid_stamp(s text)
returns boolean
language sql
immutable
as $$
  select s = any (array['house','star','heart','floppy','bolt','music','skull','leaf','sun','flame','moon','coffee']);
$$;

create or replace function public.cleanup_community_rate_events()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  delete from public.community_rate_events where at < clock_timestamp() - interval '24 hours';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.cleanup_community_rate_events() from public, anon, authenticated;

-- ---------------------------------------------------------------- owner moderation (token checked)
create or replace function public.set_entry_flags(entry_id uuid, token text, p_seen boolean default null, p_hidden boolean default null, p_pinned boolean default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare hid uuid;
begin
  select homestead_id into hid from public.guestbook_entries where id = entry_id;
  if hid is null then return; end if;
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  update public.guestbook_entries
     set seen = coalesce(p_seen, seen), hidden = coalesce(p_hidden, hidden), pinned = coalesce(p_pinned, pinned)
   where id = entry_id;
end;
$$;
grant execute on function public.set_entry_flags(uuid, text, boolean, boolean, boolean) to anon, authenticated;

create or replace function public.reply_to_entry(entry_id uuid, token text, p_reply text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare hid uuid; txt text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  select homestead_id into hid from public.guestbook_entries where id = entry_id;
  if hid is null then return; end if;
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  if txt is not null and char_length(txt) > 500 then
    raise exception 'reply is too long' using errcode = '54000';
  end if;
  update public.guestbook_entries
     set reply = txt, replied_at = case when txt is null then null else now() end, seen = true
   where id = entry_id;
end;
$$;
grant execute on function public.reply_to_entry(uuid, text, text) to anon, authenticated;

-- Owner view of the guestbook: includes hidden entries. Returns nothing for a wrong token.
create or replace function public.list_guestbook_owner(hid uuid, token text)
returns setof public.guestbook_entries
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  return query select * from public.guestbook_entries g where g.homestead_id = hid order by g.created_at desc;
end;
$$;
grant execute on function public.list_guestbook_owner(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------- entry reactions (anon, rate limited)
create table if not exists public.entry_reactions (
  entry_id uuid not null references public.guestbook_entries(id) on delete cascade,
  stamp text not null check (public.hs_valid_stamp(stamp)),
  count integer not null default 0 check (count between 0 and 9999),
  primary key (entry_id, stamp)
);
alter table public.entry_reactions enable row level security;
revoke all on public.entry_reactions from anon, authenticated;
grant select on public.entry_reactions to anon, authenticated;
drop policy if exists "read reactions" on public.entry_reactions;
create policy "read reactions" on public.entry_reactions for select using (true);

create or replace function public.react_to_entry(p_entry uuid, p_stamp text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare hid uuid; n integer;
begin
  if not public.hs_valid_stamp(p_stamp) then
    raise exception 'unknown stamp' using errcode = '22023';
  end if;
  select homestead_id into hid from public.guestbook_entries g where g.id = p_entry and not g.hidden;
  if hid is null then
    raise exception 'that entry does not exist' using errcode = '22023';
  end if;
  perform public.hs_rate_check(hid::text, 'react', 30, 300);
  insert into public.entry_reactions (entry_id, stamp, count) values (p_entry, p_stamp, 1)
  on conflict (entry_id, stamp) do update set count = least(public.entry_reactions.count + 1, 9999)
  returning count into n;
  return n;
end;
$$;
grant execute on function public.react_to_entry(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------- guest passport (anon, spam checked, rate limited)
create table if not exists public.page_stamps (
  homestead_id uuid not null references public.homesteads(id) on delete cascade,
  stamper text not null check (char_length(stamper) between 1 and 30),
  stamp text not null check (public.hs_valid_stamp(stamp)),
  created_at timestamptz not null default now(),
  primary key (homestead_id, stamper)
);
alter table public.page_stamps enable row level security;
revoke all on public.page_stamps from anon, authenticated;
grant select on public.page_stamps to anon, authenticated;
drop policy if exists "read page stamps" on public.page_stamps;
create policy "read page stamps" on public.page_stamps for select using (true);

-- One stamp per name per page; stamping again with the same name swaps the stamp.
create or replace function public.stamp_page(hid uuid, p_name text, p_stamp text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(nm) < 1 or char_length(nm) > 30 then
    raise exception 'name must be 1 to 30 characters' using errcode = '23514';
  end if;
  if public.hs_spam_reason(nm) is not null or nm ~* '(https?://|www\.)' then
    raise exception 'stamp rejected: that name looks like spam' using errcode = '23514';
  end if;
  if not public.hs_valid_stamp(p_stamp) then
    raise exception 'unknown stamp' using errcode = '22023';
  end if;
  if not exists (select 1 from public.homesteads h where h.id = hid and h.published) then
    raise exception 'that page does not exist' using errcode = '22023';
  end if;
  perform public.hs_rate_check(hid::text, 'stamp', 10, 100);
  insert into public.page_stamps (homestead_id, stamper, stamp) values (hid, nm, p_stamp)
  on conflict (homestead_id, stamper) do update set stamp = excluded.stamp, created_at = now();
end;
$$;
grant execute on function public.stamp_page(uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------- neighbourhood bulletin board
create table if not exists public.neighbourhood_bulletins (
  neighbourhood_slug text primary key check (neighbourhood_slug in
    ('siliconvalley','heartland','soho','sunsetstrip','enchantedforest','motorcity')),
  note text not null check (char_length(note) between 1 and 140),
  homestead_id uuid references public.homesteads(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.neighbourhood_bulletins enable row level security;
revoke all on public.neighbourhood_bulletins from anon, authenticated;
grant select on public.neighbourhood_bulletins to anon, authenticated;
drop policy if exists "read bulletins" on public.neighbourhood_bulletins;
create policy "read bulletins" on public.neighbourhood_bulletins for select using (true);

-- Any owner in a neighbourhood can pin one note for it (the latest replaces the previous one). An empty note clears it.
create or replace function public.set_bulletin(hid uuid, token text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare slug text; txt text := btrim(coalesce(p_note, ''));
begin
  if not public.hs_token_matches(hid, token) then
    raise exception 'not the owner of this homestead' using errcode = '42501';
  end if;
  select neighbourhood_slug into slug from public.homesteads where id = hid;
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

-- ---------------------------------------------------------------- stats for Explore
create or replace function public.community_stats()
returns table (homestead_id uuid, views bigint, entries bigint, stamps bigint)
language sql
stable
security definer
set search_path = public
as $$
  select h.id,
         coalesce((select pv.count from public.page_views pv where pv.homestead_id = h.id), 0),
         (select count(*) from public.guestbook_entries g where g.homestead_id = h.id and not g.hidden),
         (select count(*) from public.page_stamps s where s.homestead_id = h.id)
    from public.homesteads h
   where h.published;
$$;
grant execute on function public.community_stats() to anon, authenticated;

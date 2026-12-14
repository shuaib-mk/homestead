-- Server-side guestbook protection: spam check and a per-homestead rate limit, enforced in a BEFORE INSERT trigger
-- so a client that skips the browser checks (or the 30 s client cooldown) is still limited.
--
-- Spam rules mirror spamReason() in src/lib/guestbook.ts. Keep both in sync:
--   1. more than 2 links (http://, https://, www.)
--   2. links make up more than half of the non-space characters
--   3. the same character 12 or more times in a row
--   4. the same word 4 or more times in a row (case-insensitive)
--
-- Rate limit: anonymous visitors have no identity, so the limit is per homestead, not per person:
-- at most 10 entries per page in any 10 minutes and 100 per page in any 24 hours. The trade-off is that
-- a flooder can use up a page's quota for a while. Real per-visitor limits need sign-in or an edge function with IPs.
--
-- Events are recorded in guestbook_rate_events (not derived from guestbook_entries) so that deleting entries
-- does not reset the limit. Old events are pruned on every insert for that homestead; the optional scheduled
-- cleanup below removes events for pages nobody has signed lately.

create table if not exists public.guestbook_rate_events (
  homestead_id uuid not null references public.homesteads(id) on delete cascade,
  at timestamptz not null default clock_timestamp()
);
create index if not exists guestbook_rate_events_idx on public.guestbook_rate_events (homestead_id, at desc);
alter table public.guestbook_rate_events enable row level security;
revoke all on public.guestbook_rate_events from anon, authenticated;

create or replace function public.hs_spam_reason(msg text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  link_count int;
  link_chars int;
  text_chars int;
begin
  select count(*), coalesce(sum(length(m[1])), 0)
    into link_count, link_chars
    from regexp_matches(msg, '((?:https?://|www\.)\S+)', 'gi') as m;
  text_chars := length(regexp_replace(msg, '\s', '', 'g'));
  if link_count > 2 then return 'too many links'; end if;
  if link_count > 0 and link_chars * 2 > text_chars then return 'mostly a link'; end if;
  if msg ~ '(.)\1{11,}' then return 'repeated character'; end if;
  if msg ~* '\y(\w+)(\s+\1\y){3,}' then return 'repeated word'; end if;
  return null;
end;
$$;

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

drop trigger if exists guestbook_guard on public.guestbook_entries;
create trigger guestbook_guard before insert on public.guestbook_entries
  for each row execute function public.guestbook_guard();

-- Cleanup: removes rate events older than 24 hours everywhere. Callable only by privileged roles.
create or replace function public.cleanup_guestbook_rate_events()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  delete from public.guestbook_rate_events where at < clock_timestamp() - interval '24 hours';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.cleanup_guestbook_rate_events() from public, anon, authenticated;

-- Optional scheduling with pg_cron (enable the extension in the Supabase dashboard under Database > Extensions):
--   select cron.schedule('homestead-rate-cleanup', '17 * * * *', $$select public.cleanup_guestbook_rate_events()$$);
-- Without pg_cron nothing breaks: the trigger already prunes events for the page being signed.

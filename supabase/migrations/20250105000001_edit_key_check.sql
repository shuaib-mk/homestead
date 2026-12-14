-- Edit-key recovery: lets a browser check an edit key before it starts saving with it.
--
-- Security model (unchanged from 20250102000000_owner_edit_token.sql):
--   * The owner token is generated in the browser and only its SHA-256 hash is stored in homesteads.edit_token_hash.
--   * check_edit_token() answers true or false for one page and one token. It never returns the hash.
--   * The token is 256 random bits, so guessing is not practical; the call is still rate limited per page
--     (10 per 10 minutes, 50 per 24 hours) so the function cannot be used to hammer a page.
--   * Anyone holding the key can edit the page. That is the point of the key, and the UI says so.

create or replace function public.check_edit_token(hid uuid, token text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  perform public.hs_rate_check(hid::text, 'keycheck', 10, 50);
  return public.hs_token_matches(hid, token);
end;
$$;
revoke all on function public.check_edit_token(uuid, text) from public;
grant execute on function public.check_edit_token(uuid, text) to anon, authenticated;

# Security

Homestead is a small personal-homepage app. This file says what is protected, what is not, where each rule is enforced and how each claim was checked. Where a claim has no test behind it, it says so.

**What was and was not run.** The server rules are SQL migrations. They have only ever run on PGlite (Postgres compiled to WASM) with hand-made `anon` and `authenticated` roles: `node scripts/migration-test.mjs`. No live Supabase project exists in this repository's environment, so PostgREST, `supabase-js` against a real project, Supabase Auth and Supabase's own roles and grants were **not** exercised. The live site at homesteadd.vercel.app runs in demo mode, which has no server at all.

## 1. What "anyone can edit anyone's homestead" meant

| Mode | Before the security branches | Now |
| --- | --- | --- |
| **Demo** (no `VITE_SUPABASE_*`, what Vercel serves) | Pages live in the visiting browser's `localStorage`. Nobody could change another person's page, because nobody else's page is in your browser. But `/build/<any page>` opened a full editor for any page in *your* browser, including the five samples, and a builder save did not check ownership. | `/build/...` shows "This is not your homestead" with no editing, export, snapshot or moderation controls unless this browser holds the page's edit key. `localRepo` also refuses saves, moderation, replies and bulletins for pages the browser does not own. Checked by `scripts/ownership.mjs` and `src/lib/repo/rotate.test.ts`. Data is still per browser: demo mode gives no protection against the person at the keyboard, and clearing storage loses pages. |
| **Supabase** | The first migration (`20250101000000_init.sql`) had `using (true)` update and delete policies, so anyone with the public anon key could rewrite or delete any page or guestbook entry. That was a real hole. | `20250102000000_owner_edit_token.sql` removed those policies and revoked direct UPDATE and DELETE. Every owner write is a `security definer` function that takes the edit token, hashes it with SHA-256 and compares it with `homesteads.edit_token_hash`. The hash column is not selectable by `anon`. |

So in demo mode "edit anyone's page" was never a cross-user attack, only a missing gate. In Supabase mode it was a real, open write hole that has been closed on the server since migration 2, and later migrations closed smaller ones (section 5).

## 2. Where each rule is enforced

| Layer | What it does | Is it security? |
| --- | --- | --- |
| **Postgres (SQL migrations)** | Column grants, RLS policies, token-checked functions, input shape and size checks, rate limits, triggers. | Yes. The only layer that holds against someone who skips the website and calls the API directly. Tested on PGlite only. |
| **Repo layer** (`src/lib/repo/*`) | Refuses owner actions when the browser holds no key; in demo mode this is the only enforcement. | Demo mode only. In Supabase mode it is a courtesy: the server decides. |
| **UI** (`NotYourHomestead`, `repo.isOwner` checks) | Hides owner controls from non-owners. | No. Convenience. Do not rely on it. |
| **Headers** (`vercel.json`) | CSP, COOP, nosniff, frame and referrer policy. | Defence in depth for the website. |

## 3. Threat model

**Assets:** the content of a page and its owner's ability to change it; guestbook entries (visitors' words); the edit key; counters and community boards (low value).

**Attackers considered:**
1. *Anonymous API caller.* Has the public anon key and the page ids (ids are public). Calls any table or function directly.
2. *Owner of a different page.* Holds a valid key, for another page.
3. *Visitor with a browser.* Signs guestbooks, reacts, stamps pages. May be a script.
4. *Hostile page author.* Puts script, HTML, odd URLs, huge or malformed content into their own page, a guestbook entry, an import file or a zip, hoping to hurt visitors or other owners.
5. *Someone who gets a copy of an edit key.* Shared by mistake, left on a lost device, pasted in a chat.

**Not in scope:** a compromised Supabase project, a compromised Vercel account, a malicious browser extension, malware on the owner's device, and nation-state anything.

## 4. Protected, with the evidence

Counts come from the last full run (see section 8).

| Claim | Evidence |
| --- | --- |
| Without the right key, nobody can change a page, delete or moderate its guestbook, reply to entries, list hidden entries, pin its bulletin or rotate its key. This holds for **anon with no token, anon with a wrong token, and anon holding the valid token of another page**; the victim's tables are byte-identical afterwards (md5 of every table, including the hash column, read as the owner role). | `migration-test.mjs`, "attack ..." checks for `update_homestead`, `delete_guestbook_entry`, `set_entry_flags`, `reply_to_entry`, `list_guestbook_owner`, `set_bulletin`, `rotate_edit_token`, `check_edit_token` (3 attackers each). |
| Direct table access is denied: no UPDATE or DELETE on any table, no INSERT on counters, reactions, stamps or bulletins, no read of `edit_token_hash` (not by column, not by `where` filter), no reading of the rate-limit tables, no calling internal helpers. | 27 "direct: ..." checks, each also asserting the victim snapshot is unchanged. |
| A guestbook visitor cannot set `hidden`, `reply`, `id` or `created_at`. `created_at` is the server clock. | Existing checks plus "direct: guestbook insert ..." |
| A new page needs a well-formed edit key hash, **for every id including the five sample ids**; `blocks` must be an array and `theme` an object, at most 500 000 and 20 000 bytes; `created_at` is the server clock; at most 30 claims per neighbourhood per 10 minutes (300 a day). | "claim: ..." checks (10 rejected shapes, a valid claim, the forced date, the 30 of 40 flood). |
| Nobody can squat a sample id. The migration creates the five sample pages itself, the insert policy has no exception for them, and the insert trigger has no bypass. A sample id that was already squatted with no key before this migration is reset to the sample content when it runs; a sample id that has a key is never touched. | 14 new "samples: ..." and "migration: ..." checks in `migration-test.mjs` (anon insert of a free sample id, of a deleted one, with an explicit null hash; created_at override on a sample id; reset of a squatter; owned page untouched), `src/data/seedSql.test.ts`. Putting `or hs_is_sample(id)` back into the policy made 3 of them fail. |
| The migration does not abort on an old oversized or malformed row. The shape constraint is added `NOT VALID` (new writes are checked at once) and validated if every old row passes, otherwise a warning with the query to find the rows. | "migration: ..." checks (an oversized row inserted before a re-run: no abort, constraint stays NOT VALID, new oversized claim still rejected, validated once the row is gone). |
| `seed_page_views` and `seed_guestbook_entries` only touch the five sample pages and never a page with a token. Before migration 8 they would write to any token-less page, including one made by direct insert. | "attack seed_..." checks; removing the allowlist from `seed_page_views` made 4 of them fail. |
| `increment_page_views` adds at most 60 per 10 minutes and 2000 per day per page, never errors for a real page, and rejects unknown pages. | "views: ..." checks; removing the limiter made the cap check fail (41 -> 121). |
| Key rotation: the current key is required; the old key stops working immediately; the new hash must be 64 lower-case hex characters; other pages are untouched. | 17 "rotate: ..." SQL checks plus the 3 attacker checks, 12 unit tests in `rotate.test.ts` (demo and a mocked Supabase client), one browser run in `ownership.mjs` at 390 and 1440. |
| A rotation that is cut off does not lose the new key. The browser writes the new key to storage as a pending key BEFORE the server call, and refuses to rotate if the browser will not store it. If the response is lost, it asks `check_edit_token` which key the server holds and promotes or drops the pending key; if it cannot ask, the pending key stays and is settled the next time the key is read or a save is refused. | 7 tests in `rotate.test.ts` ("a rotation that is cut off"). Making the pending write conditional on nothing (storing after the call, as before) made 5 of them fail. Tested against a mocked client and a fake storage, not a real flaky network. |
| The page size check in the browser measures what the server measures: UTF-8 bytes of the jsonb text form, with a 50 000 byte margin under the 500 000 cap. | `src/lib/pageSize.test.ts` compares `jsonbBytes()` with `octet_length(blocks::jsonb::text)` on PGlite for the five sample pages and tricky strings (quotes, commas and colons inside strings, Hebrew, Chinese, an emoji). Not a proof for every possible page. |
| Untrusted JSON (imports, storage) cannot pollute prototypes or nest beyond 24 levels; zip imports are capped at 20 files and 8 MB each. | Unit tests (`safeJson.test.ts`, `zip.test.ts`). |
| User text renders as text; a hostile guestbook entry does not execute. | `smoke.mjs` XSS check. |
| The CSP has **no** `'unsafe-inline'` in `style-src` and the whole app works under it. | `scripts/csp.mjs`, section 6. |

**Guards were removed to prove the tests bite.** Five times, one at a time: dropping the sample allowlist from `seed_page_views` (4 attacker checks failed), dropping the token check from `rotate_edit_token` (13 failed, the victim's hash was changed by the "no token" attacker), loosening the claim policy to `with check (true)` (2 failed), removing the view limiter (1 failed) and, after the review fixes, putting `or hs_is_sample(id)` back into the claim policy (3 failed). The pending-key write in `rotateEditKey` was also disabled (5 unit tests failed). Each file was restored and the run was green again. The first four were run before the review fixes and not repeated.

## 5. Every write path and who may call it

"Gate" is what the server checks. Direct writes to every table are revoked from `anon` and `authenticated` unless a row says otherwise.

| Path | Who may call | Gate and limits | Why |
| --- | --- | --- | --- |
| `INSERT homesteads` (claim) | Anyone | RLS: `edit_token_hash` not null (or a sample id). Column grant: content columns only. Table checks: name format and reserved names, title at most 120, JSON shape and size. Trigger: `created_at` forced, 30 claims per hood per 10 minutes. | Claiming is free and anonymous by design. |
| `update_homestead` | Holder of the page's key | Token hash match, JSON shape and size. | Owner edits and publish. |
| `rotate_edit_token` | Holder of the page's current key | Token match, new hash format. | Retire a leaked or lost key. |
| `check_edit_token` | Anyone | Returns true or false for one page and token. No quota (a quota let anyone lock the owner out; the token is 256 random bits). Never returns the hash. | Lets a browser test a pasted key before trusting it. |
| `INSERT guestbook_entries` | Anyone | Column grant (page, name, message). Trigger: spam rules, 10 per 10 minutes and 100 per day per page, `created_at` server clock, moderation fields reset. | Visitors sign. |
| `delete_guestbook_entry` | Key holder | Token match for the entry's page. | Owner moderation. |
| `set_entry_flags` (seen, hide, pin) | Key holder | Token match. | Owner moderation. |
| `reply_to_entry` | Key holder | Token match, 500 characters. | Owner reply. |
| `list_guestbook_owner` | Key holder | Token match. Read, includes hidden entries. | Owner sees what they hid. |
| `react_to_entry` | Anyone | Valid stamp, entry visible, 30 per 10 minutes and 300 per day per page. | Visitor reactions. |
| `stamp_page` (passport) | Anyone | Spam-checked name, valid stamp, published page, 10 per 10 minutes and 100 per day per page. | Guest passport. |
| `set_bulletin` | Key holder of a published page in that neighbourhood (clearing needs only the key) | Token match, 140 characters, spam check, 3 per 10 minutes per neighbourhood. | Neighbourhood board. |
| `increment_page_views` | Anyone | Page must exist; 60 per 10 minutes and 2000 per day per page; over the limit it returns the current count. | Hit counter. |
| `seed_page_views`, `seed_guestbook_entries` | Anyone, but effective only for the five sample ids with no token | `hs_is_sample` allowlist; guestbook seeding only when the page has no entries; at most 100 entries. | The migration calls them once to seed the sample pages. The client no longer calls them or inserts sample pages, so after the migration they do nothing. |
| `cleanup_*_rate_events`, `hs_rate_check`, `hs_token_matches`, `guestbook_guard`, `homesteads_guard` | Nobody through the API | `execute` revoked from `public`, `anon`, `authenticated`. | Internal. |
| Reads: homesteads (not the hash), visible guestbook entries, counters, reactions, stamps, bulletins, `community_stats` | Anyone | Column grants and RLS. | The site is public. Drafts are readable by anyone who knows the address. |

## 6. Content Security Policy

`vercel.json` now serves `style-src 'self' https://fonts.googleapis.com` with **no** `'unsafe-inline'`, and `Cross-Origin-Opener-Policy: same-origin`.

Why it works: React applies `style={{...}}` through the CSSOM (`element.style.setProperty` and property assignment), and the CSP only blocks inline `style="..."` attributes that come from parsed HTML. All theme colours, patterns and the drag-and-drop transforms are CSSOM writes, so they apply. `index.html` has no inline style or script. The downloaded HTML export is a separate document that carries its own inline `<style>`; the app's policy does not apply to it.

How it was checked: `node scripts/csp.mjs` serves `vite preview` with the headers from `vercel.json` and drives landing, explore, claim, the builder (every tab, an editor, the drag handle, the key-rotation confirmation), the five sample pages, guestbook signing, text and box views and both 404s at 390 and 1440 px. It fails on any `securitypolicyviolation` event or "Content Security Policy" console message. A self-check first injects an inline script and an inline style attribute and requires the detector to report both, so a green run cannot mean a deaf detector. It also asserts the page background and `--hs-accent` really apply (a blocked style would not). Last result: 0 violations, 0 console errors, the self-check saw 4 injected violations. The same script passed with `'unsafe-inline'` present, so the removal is what was tested.

What the CSP still allows, on purpose or by limitation:
- `img-src 'self' data: https:` allows any https picture. A page author can load an image from a server they control, and that server sees each visitor's IP address and browser. This is a privacy leak, not prevented.
- `connect-src https://*.supabase.co` allows any Supabase project, not just yours. If an attacker ever got script running, that is an exfiltration route. Setting the exact project URL at deploy time would narrow it. Not done.
- `font-src` and `style-src` allow Google Fonts.

**Not added: `Cross-Origin-Resource-Policy`.** `same-site` would stop other websites from embedding our images, including `og.png`, which link previews load. No script here can prove link-preview consumers keep working, so it was left out. COOP `same-origin` was added because the app opens no popups and every external link uses `rel="noopener noreferrer"`; `csp.mjs` confirms the headers are served and `window.opener` is null. COOP was not tested against any embedding partner either.

## 7. Not protected, and known limits

- **The edit key is a bearer secret.** Whoever holds the string edits the page. It sits in `localStorage` and in the RPC request body (over TLS). Any script that runs on the origin (an XSS bug, a malicious extension) can read it. There is no second factor. Rotation retires a leaked key, but only after you know it leaked.
- **A lost key means lost editing.** There is no recovery without a copy of the key. A project owner with database access can reset a hash by hand.
- **Anyone can use up a neighbourhood's claim quota.** The limit is 30 claims per 10 minutes and 300 per day per neighbourhood, shared by everyone. A script that claims 30 pages with random names blocks every honest claim there for ten minutes, and 300 pages for a day. The junk pages are cheap and permanent. There is no fix without an identity (Auth, a CAPTCHA, or proof of work), none is built, and the limit was not raised because that only makes filling a neighbourhood easier. The test `claim: flood limited per neighbourhood` shows the cap, which is also the attack.
- **Rate limits are per page or per neighbourhood, not per person.** Visitors are anonymous. A flooder can use up a page's guestbook, reaction or stamp quota for a while, which also locks out honest visitors for that window. The 30 second guestbook cooldown is client-side only.
- **Claiming addresses is free and unlimited per person**, only capped per neighbourhood per 10 minutes. Name squatting and filling a neighbourhood are possible. The same cap can also stop honest claims during a flood.
- **Counters and reactions are vanity numbers.** A script can add 2000 views a day to any page and reach any reaction count. The same limit undercounts honest traffic: past 60 views in ten minutes or 2000 in a day a page stops counting for a while. The hit counter now says "Approximate. Busy pages stop counting for a while." The limit is still per page, not per visitor.
- **The bulletin** can be replaced by the owner of any published page in that neighbourhood, and anyone can make one.
- **Sample ids and the migration.** The sample pages are inserted by the migration, so the migration must be run by the project owner (the SQL editor or `supabase db push`). Someone who inserted a sample id **with** a valid key before the migration owns that page and keeps it. A squatter without a key is reset. The sample content in the migration is a copy of `src/data/seeds.ts` with dates fixed at generation time (`scripts/gen-sample-seed.mjs`).
- **Rotation can still end in a state the user must resolve.** If the response is lost and the server cannot be asked either, the new key is kept in this browser as a pending key and the old key may or may not still work. The message says so. If the browser's storage is cleared in that window, and the server did commit, the page is lost. This was not tested on a real network.
- **Drafts and hidden entries.** Drafts are readable by anyone who knows the address. Hidden entries are not readable through the API but stay in the table for the project owner.
- **Content moderation.** Spam rules are simple pattern checks. There is no abuse reporting, no takedown tool and no image scanning.
- **Not run:** a live Supabase project, a second database connection racing the rate limiters, PostgREST's own behaviour, headers served by Vercel itself (only `vite preview` with the same file), any penetration test by a person, any screen-reader test.
- **Demo mode is not a security boundary.** Anyone who can open the browser can read `localStorage`, including edit keys.

## 8. Reproduce the checks

```
npm run build
npm test                          # unit tests, includes key rotation
node scripts/migration-test.mjs   # SQL on PGlite, attacker roles
node scripts/csp.mjs              # CSP violations, headers
node scripts/ownership.mjs        # demo-mode gate and rotation in a browser
node scripts/smoke.mjs && node scripts/e2e-public.mjs && node scripts/e2e-builder.mjs && node scripts/qa.mjs && node scripts/a11y.mjs
```

## 9. Upgrade path: Supabase Auth

Edit keys are a stopgap that avoids sign-up. The proper fix is real identities:

1. Add `owner_id uuid references auth.users(id)` to `homesteads`; claiming sets `owner_id = auth.uid()` (an insert policy `with check (owner_id = auth.uid())`).
2. Replace the token-checked functions with RLS: `update` and `delete` policies `using (owner_id = auth.uid())`, guestbook moderation policies through a join on the page's `owner_id`, and `list_guestbook_owner` becomes a policy on the table. The `hs_token_matches` calls disappear.
3. Keep `edit_token_hash` for one release so existing pages can be claimed: a signed-in user presents the old key once, the function checks it, sets `owner_id = auth.uid()` and clears the hash.
4. Move rate limits from per page to per `auth.uid()` where it makes sense (claims, signatures), which fixes the lock-out-by-flooding trade-off for signed-in users. Anonymous guestbook signing still needs an edge function with IP limits or a CAPTCHA.
5. Sessions live in cookies or Supabase's storage rather than a hand-held key, so loss of a device is handled by signing in elsewhere.

Not built, not tested. The tests in `migration-test.mjs` would need the same three attackers, replaced by "another signed-in user", "anon" and "service role is the only bypass".

## 10. Reporting a vulnerability

Please do not post details in a public issue. Use GitHub's private vulnerability reporting on [shuaib-mk/homestead](https://github.com/shuaib-mk/homestead/security) (Security tab, "Report a vulnerability") if it is enabled for the repository. If that option is missing, open an issue that says only that you have a security report and how to reach you, with no details, and the maintainer will move the conversation somewhere private. This is a hobby project with one maintainer: there is no bug bounty and no response-time promise.

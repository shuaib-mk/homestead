import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
// Applies the migrations in order to an in-process Postgres (PGlite) and checks the owner-token rules as the anon role.
// Run: node scripts/migration-test.mjs
const db = new PGlite()
await db.exec(`create role anon nologin; create role authenticated nologin; create schema if not exists extensions;`)
const dir=new URL('../supabase/migrations/', import.meta.url).pathname
let init = fs.readFileSync(dir+'20250101000000_init.sql','utf8').replace('create extension if not exists pgcrypto;','')
await db.exec(`alter default privileges in schema public grant all on tables to anon, authenticated;`)
await db.exec(init)
await db.exec(`grant usage on schema public to anon, authenticated`)
await db.exec(fs.readFileSync(dir+'20250102000000_owner_edit_token.sql','utf8'))
await db.exec(fs.readFileSync(dir+'20250102000000_owner_edit_token.sql','utf8'))
const rl = fs.readFileSync(dir+'20250103000001_guestbook_rate_limit.sql','utf8')
await db.exec(rl)
await db.exec(rl) // idempotent
const com = fs.readFileSync(dir+'20250104000001_community.sql','utf8')
await db.exec(com)
await db.exec(com) // idempotent
const hash = (await db.query(`select encode(sha256(convert_to('tok','utf8')),'hex') h`)).rows[0].h
const hid='00000000-0000-4000-8000-000000000001', seed='00000000-0000-4000-8000-000000000002'
await db.exec(`set role anon`)
const t=async(n,q,exp)=>{let r;try{await db.query(q);r='ok'}catch(e){r='err: '+e.message}
 const pass = exp==='err'? r.startsWith('err') : r==='ok'; console.log(pass?'PASS':'FAIL',n,pass?'':r); if(!pass) process.exitCode=1}
await t('insert owned',`insert into homesteads(id,neighbourhood_slug,name,edit_token_hash) values('${hid}','soho','mine','${hash}')`)
await t('insert seed',`insert into homesteads(id,neighbourhood_slug,name) values('${seed}','soho','seedy')`)
await t('bad hash',`insert into homesteads(id,neighbourhood_slug,name,edit_token_hash) values(gen_random_uuid(),'soho','bad','x')`,'err')
await t('select cols',`select id,name,blocks from homesteads`)
await t('select hash denied',`select edit_token_hash from homesteads`,'err')
await t('select * denied',`select * from homesteads`,'err')
await t('direct update denied',`update homesteads set title='x'`,'err')
await t('direct delete denied',`delete from homesteads`,'err')
await t('rpc wrong token',`select update_homestead('${hid}','nope','t','{}','[]',true)`,'err')
await t('rpc seed page',`select update_homestead('${seed}','tok','t','{}','[]',true)`,'err')
await t('rpc ok',`select update_homestead('${hid}','tok','Hello','{}','[]',false)`)
console.log((await db.query(`select title,published from homesteads where id='${hid}'`)).rows)
await t('sign',`insert into guestbook_entries(id,homestead_id,author_name,message) values('00000000-0000-4000-8000-0000000000aa','${hid}','a','m')`)
await t('direct gb delete denied',`delete from guestbook_entries`,'err')
await t('gb delete wrong',`select delete_guestbook_entry('00000000-0000-4000-8000-0000000000aa','bad')`,'err')
await t('gb delete ok',`select delete_guestbook_entry('00000000-0000-4000-8000-0000000000aa','tok')`)
console.log((await db.query(`select count(*) from guestbook_entries`)).rows)
await t('seed views seedpage',`select seed_page_views('${seed}',500)`)
await t('seed views owned (noop)',`select seed_page_views('${hid}',500)`)
console.log((await db.query(`select * from page_views`)).rows)
await t('increment',`select increment_page_views('${seed}')`)
await t('page_views direct insert denied',`insert into page_views values('${hid}',9)`,'err')
await t('hs_token_matches denied',`select hs_token_matches('${hid}','tok')`,'err')

// ---- guestbook spam + rate limit (20250103000001) ----
const gb = (n) => `insert into guestbook_entries(homestead_id,author_name,message) values('${hid}','a',$m$${n}$m$)`
const expectErr = async (n, q, re) => {
  let r = 'ok'; try { await db.query(q) } catch (e) { r = e.message }
  const pass = re.test(r); console.log(pass ? 'PASS' : 'FAIL', n, pass ? '' : r); if (!pass) process.exitCode = 1
}
// Same cases as spamReason() in src/lib/guestbook.test.ts
const spamCases = [
  ['Loved the page, the colours are great!', null],
  ['Great band. Their tape is here: https://example.org/tape and they play on Friday night downtown.', null],
  ['See www.a.com and www.b.com for photos from the whole summer trip, both are fun.', null],
  ['no no no, I really mean it', null],
  ['woooow, nice', null],
  ['buy it, buy it, buy it', null],
  ['hello https://a.com https://b.com https://c.com and a long enough sentence here', 'too many links'],
  ['hi https://spam.example/buy-pills-now-cheap-cheap', 'mostly a link'],
  ['wooooooooooooooow', 'repeated character'],
  ['buy buy buy buy now', 'repeated word'],
  ['Buy buy BUY buy now', 'repeated word'],
]
for (const [msg, want] of spamCases) {
  const got = (await db.query(`select hs_spam_reason($m$${msg}$m$) r`)).rows[0].r
  const pass = got === want; console.log(pass ? 'PASS' : 'FAIL', `spam parity: ${msg.slice(0, 40)} -> ${got}`); if (!pass) process.exitCode = 1
}
await expectErr('spam insert rejected', gb('hello https://a.com https://b.com https://c.com and a long enough sentence here'), /rejected: too many links/)
await expectErr('repeated-word insert rejected', gb('buy buy buy buy now'), /rejected: repeated word/)
await t('clean insert still allowed', gb('Lovely page, thanks for sharing it.'))
await t('rate events table hidden from anon', `select * from guestbook_rate_events`, 'err')
await t('cleanup not callable by anon', `select cleanup_guestbook_rate_events()`, 'err')
await t('guard function not callable by anon', `select guestbook_guard()`, 'err')
// Rate limit: 10 per 10 minutes per homestead. Entries so far on this page: 1 clean insert + the earlier 'sign' (deleted, but events persist).
const evCount = async () => (await db.query(`select count(*)::int c from guestbook_rate_events`)).rows[0].c
await db.exec(`reset role`)
const before = await evCount()
await db.exec(`set role anon`)
let accepted = 0
for (let i = 0; i < 12; i++) { try { await db.query(gb(`message number ${i} with distinct words ${i * 7}`)); accepted++ } catch { /* limit reached */ } }
const rateOk = before + accepted === 10
console.log(rateOk ? 'PASS' : 'FAIL', `rate limit: ${before} prior + ${accepted} accepted = ${before + accepted} (cap 10 per 10 min)`); if (!rateOk) process.exitCode = 1
await expectErr('11th signature in 10 minutes rejected', gb('one more please, thank you kindly'), /try again later/)
await db.exec(`reset role`)
await db.query(`delete from guestbook_entries`)
await db.exec(`set role anon`)
await expectErr('deleting entries does not reset the limit', gb('after the owner cleared the book'), /try again later/)
await db.exec(`reset role`)
await db.exec(`update guestbook_rate_events set at = clock_timestamp() - interval '11 minutes'`)
await db.exec(`set role anon`)
await t('window slides: allowed again after 10 minutes', gb('a quiet hour later, hello again'))
await db.exec(`reset role`)
await db.exec(`update guestbook_rate_events set at = clock_timestamp() - interval '2 days'`)
const cleaned = (await db.query(`select cleanup_guestbook_rate_events() n`)).rows[0].n
const cleanPass = cleaned >= 1 && (await evCount()) === 0
console.log(cleanPass ? 'PASS' : 'FAIL', `cleanup removed ${cleaned} stale events`); if (!cleanPass) process.exitCode = 1

// ---- community (20250104000001) ----
const E1 = '00000000-0000-4000-8000-0000000000e1'
const other = '00000000-0000-4000-8000-000000000003'
await db.exec(`reset role`)
await db.exec(`insert into homesteads(id,neighbourhood_slug,name,edit_token_hash) values('${other}','soho','neighbour','${(await db.query(`select encode(sha256(convert_to('tok2','utf8')),'hex') h`)).rows[0].h}')`)
await db.exec(`delete from guestbook_entries`)
await db.exec(`set role anon`)
await t('community: visitor signs', `insert into guestbook_entries(id,homestead_id,author_name,message) values('${E1}','${hid}','visitor','nice page, really')`)
await t('community: visitor cannot insert hidden flag', `insert into guestbook_entries(homestead_id,author_name,message,hidden) values('${hid}','v','sneaky entry here',true)`, 'err')
await t('community: visitor cannot insert reply', `insert into guestbook_entries(homestead_id,author_name,message,reply) values('${hid}','v','sneaky entry again',$$hi$$)`, 'err')
await t('community: direct update of flags denied', `update guestbook_entries set pinned = true`, 'err')
// owner moderation
await t('community: flags wrong token', `select set_entry_flags('${E1}','nope',true,null,null)`, 'err')
await t('community: flags other owner token', `select set_entry_flags('${E1}','tok2',true,null,null)`, 'err')
await t('community: reply wrong token', `select reply_to_entry('${E1}','nope','hi')`, 'err')
await t('community: owner list wrong token', `select * from list_guestbook_owner('${hid}','nope')`, 'err')
await t('community: owner marks seen and pins', `select set_entry_flags('${E1}','tok',true,null,true)`)
await t('community: owner replies', `select reply_to_entry('${E1}','tok','Thanks for visiting!')`)
await t('community: reply too long rejected', `select reply_to_entry('${E1}','tok',repeat('ab ', 200))`, 'err')
const row = async (q) => (await db.query(q)).rows[0]
const st = await row(`select seen, pinned, hidden, reply from guestbook_entries where id='${E1}'`)
const stOk = st.seen && st.pinned && !st.hidden && st.reply === 'Thanks for visiting!'
console.log(stOk ? 'PASS' : 'FAIL', 'community: flags and reply stored', JSON.stringify(st)); if (!stOk) process.exitCode = 1
await t('community: owner hides entry', `select set_entry_flags('${E1}','tok',null,true,null)`)
const pubCount = (await db.query(`select count(*)::int c from guestbook_entries`)).rows[0].c
console.log(pubCount === 0 ? 'PASS' : 'FAIL', `community: hidden entry invisible to anon (${pubCount} visible)`); if (pubCount !== 0) process.exitCode = 1
const ownerList = (await db.query(`select * from list_guestbook_owner('${hid}','tok')`)).rows
console.log(ownerList.length === 1 && ownerList[0].hidden ? 'PASS' : 'FAIL', 'community: owner still sees hidden entry'); if (!(ownerList.length === 1 && ownerList[0].hidden)) process.exitCode = 1
await t('community: react to hidden entry rejected', `select react_to_entry('${E1}','star')`, 'err')
await t('community: owner unhides', `select set_entry_flags('${E1}','tok',null,false,null)`)
// reactions
await t('community: react ok', `select react_to_entry('${E1}','star')`)
await t('community: react unknown stamp rejected', `select react_to_entry('${E1}','poop')`, 'err')
await t('community: react missing entry rejected', `select react_to_entry('00000000-0000-4000-8000-0000000000ff','star')`, 'err')
await t('community: reactions direct insert denied', `insert into entry_reactions values('${E1}','star',5000)`, 'err')
await t('community: reactions direct update denied', `update entry_reactions set count = 9999`, 'err')
await t('community: reactions readable', `select * from entry_reactions`)
await t('community: react again', `select react_to_entry('${E1}','star')`)
const rc = (await db.query(`select count from entry_reactions where entry_id='${E1}' and stamp='star'`)).rows[0].count
console.log(rc === 2 ? 'PASS' : 'FAIL', `community: reaction counted (${rc})`); if (rc !== 2) process.exitCode = 1
let reacted = 0
for (let i = 0; i < 40; i++) { try { await db.query(`select react_to_entry('${E1}','heart')`); reacted++ } catch { /* limit */ } }
const reactOk = reacted + 2 === 30
console.log(reactOk ? 'PASS' : 'FAIL', `community: reaction rate limit (${reacted + 2} accepted, cap 30 per 10 min)`); if (!reactOk) process.exitCode = 1
await expectErr('community: reaction over quota rejected', `select react_to_entry('${E1}','sun')`, /try again later/)
// guest passport
await t('community: owner republishes page', `select update_homestead('${hid}','tok','Hello','{}','[]',true)`)
await t('community: stamp page', `select stamp_page('${hid}','Wanderer','star')`)
await t('community: stamp again swaps stamp', `select stamp_page('${hid}','Wanderer','heart')`)
const stamps = (await db.query(`select stamper, stamp from page_stamps where homestead_id='${hid}'`)).rows
const stampOk = stamps.length === 1 && stamps[0].stamp === 'heart'
console.log(stampOk ? 'PASS' : 'FAIL', 'community: one stamp per name', JSON.stringify(stamps)); if (!stampOk) process.exitCode = 1
await t('community: stamp bad name rejected', `select stamp_page('${hid}','   ','star')`, 'err')
await t('community: stamp link name rejected', `select stamp_page('${hid}','visit www.spam.example now','star')`, 'err')
await t('community: stamp spam name rejected', `select stamp_page('${hid}','aaaaaaaaaaaaaaaa','star')`, 'err')
await t('community: stamp unknown stamp rejected', `select stamp_page('${hid}','Someone','nope')`, 'err')
await t('community: stamp missing page rejected', `select stamp_page('00000000-0000-4000-8000-0000000000ff','Someone','star')`, 'err')
await t('community: stamps direct insert denied', `insert into page_stamps(homestead_id,stamper,stamp) values('${hid}','x','star')`, 'err')
let stamped = 0
for (let i = 0; i < 15; i++) { try { await db.query(`select stamp_page('${hid}','Guest ${i}','moon')`); stamped++ } catch { /* limit */ } }
const stampRate = stamped + 2 === 10
console.log(stampRate ? 'PASS' : 'FAIL', `community: stamp rate limit (${stamped + 2} accepted, cap 10 per 10 min)`); if (!stampRate) process.exitCode = 1
await expectErr('community: stamp over quota rejected', `select stamp_page('${hid}','Latecomer','sun')`, /try again later/)
// bulletin
await t('community: bulletin wrong token', `select set_bulletin('${hid}','nope','hello hood')`, 'err')
await t('community: bulletin set by owner', `select set_bulletin('${hid}','tok','Open mic on Friday at the Rusty Bell')`)
await t('community: bulletin replaced by neighbour owner', `select set_bulletin('${other}','tok2','Garage sale on Saturday morning')`)
const bl = (await db.query(`select note, homestead_id from neighbourhood_bulletins where neighbourhood_slug='soho'`)).rows
const blOk = bl.length === 1 && bl[0].note.startsWith('Garage') && bl[0].homestead_id === other
console.log(blOk ? 'PASS' : 'FAIL', 'community: one bulletin per neighbourhood, latest wins'); if (!blOk) process.exitCode = 1
await t('community: bulletin too long rejected', `select set_bulletin('${hid}','tok',repeat('word ', 40))`, 'err')
await t('community: bulletin spam rejected', `select set_bulletin('${hid}','tok','buy buy buy buy now')`, 'err')
await t('community: bulletin direct insert denied', `insert into neighbourhood_bulletins(neighbourhood_slug,note) values('soho','x')`, 'err')
await t('community: bulletin direct delete denied', `delete from neighbourhood_bulletins`, 'err')
await t('community: bulletin readable', `select * from neighbourhood_bulletins`)
await t('community: third bulletin in window', `select set_bulletin('${hid}','tok','Third note of the morning')`)
await expectErr('community: bulletin over quota rejected', `select set_bulletin('${hid}','tok','one more note for the board')`, /try again later/)
await db.exec(`reset role`)
await db.exec(`update community_rate_events set at = clock_timestamp() - interval '11 minutes'`)
await db.exec(`set role anon`)
await t('community: bulletin cleared by owner', `select set_bulletin('${hid}','tok','')`)
await t('community: quota window slides', `select react_to_entry('${E1}','sun')`)
// stats
const stats = (await db.query(`select * from community_stats()`)).rows
const mine = stats.find((r) => r.homestead_id === hid)
const statsOk = mine && Number(mine.entries) === 1 && Number(mine.stamps) >= 2
console.log(statsOk ? 'PASS' : 'FAIL', 'community: stats readable by anon', JSON.stringify(mine)); if (!statsOk) process.exitCode = 1
await t('community: rate events hidden from anon', `select * from community_rate_events`, 'err')
await t('community: rate helper not callable by anon', `select hs_rate_check('x','y',1,1)`, 'err')
await t('community: cleanup not callable by anon', `select cleanup_community_rate_events()`, 'err')
await db.exec(`reset role`)
await db.exec(`update community_rate_events set at = clock_timestamp() - interval '2 days'`)
const cc = (await db.query(`select cleanup_community_rate_events() n`)).rows[0].n
console.log(cc >= 1 ? 'PASS' : 'FAIL', `community: cleanup removed ${cc} stale events`); if (cc < 1) process.exitCode = 1

// ---- edit-key recovery (20250105000001) ----
const ek = fs.readFileSync(dir + '20250105000001_edit_key_check.sql', 'utf8')
await db.exec(ek)
await db.exec(ek) // idempotent
await db.exec(`set role anon`)
const keyIs = async (n, q, want) => {
  let r; try { r = (await db.query(q)).rows[0].ok } catch (e) { r = 'err: ' + e.message }
  const pass = r === want; console.log(pass ? 'PASS' : 'FAIL', n, pass ? '' : r); if (!pass) process.exitCode = 1
}
await keyIs('edit key: right token matches', `select check_edit_token('${hid}','tok') ok`, true)
await keyIs('edit key: wrong token does not match', `select check_edit_token('${hid}','nope') ok`, false)
await keyIs('edit key: empty token does not match', `select check_edit_token('${hid}','') ok`, false)
await keyIs('edit key: sample page (no hash) never matches', `select check_edit_token('${seed}','tok') ok`, false)
await keyIs('edit key: unknown page does not match', `select check_edit_token('00000000-0000-4000-8000-0000000000ff','tok') ok`, false)
await t('edit key: hash still not readable', `select edit_token_hash from homesteads`, 'err')
// 20250105 limited this call; 20250106000001 removes the limit (see below)
await db.exec(`reset role`)

// ---- review fixes (20250106000001) ----
const fx = fs.readFileSync(dir + '20250106000001_review_fixes.sql', 'utf8')
await db.exec(fx)
await db.exec(fx) // idempotent
await db.exec(`delete from community_rate_events; delete from guestbook_rate_events; delete from guestbook_entries`)
await db.exec(`set role anon`)
// 1. key check has no quota: far more than the old 10 per 10 minutes, and the owner is never locked out
let answered = 0
for (let i = 0; i < 60; i++) { try { await db.query(`select check_edit_token('${hid}','guess${i}')`); answered++ } catch { /* limit */ } }
console.log(answered === 60 ? 'PASS' : 'FAIL', `fixes: key check has no quota (${answered} of 60 answered)`); if (answered !== 60) process.exitCode = 1
await keyIs('fixes: owner key still accepted after a flood of wrong guesses', `select check_edit_token('${hid}','tok') ok`, true)
await keyIs('fixes: wrong token still rejected', `select check_edit_token('${hid}','nope') ok`, false)
await t('fixes: hash still not readable', `select edit_token_hash from homesteads`, 'err')
// 2. guestbook created_at and id are server controlled
await t('fixes: client created_at rejected', `insert into guestbook_entries(homestead_id,author_name,message,created_at) values('${hid}','v','from the future, hello',$$2999-01-01$$)`, 'err')
await t('fixes: client id rejected', `insert into guestbook_entries(id,homestead_id,author_name,message) values('00000000-0000-4000-8000-0000000000b1','${hid}','v','choosing my own id here')`, 'err')
await t('fixes: normal signature accepted', `insert into guestbook_entries(homestead_id,author_name,message) values('${hid}','v','a perfectly normal hello')`)
const age = (await db.query(`select extract(epoch from (now() - created_at))::float a from guestbook_entries where message='a perfectly normal hello'`)).rows[0].a
console.log(Math.abs(age) < 60 ? 'PASS' : 'FAIL', `fixes: created_at is the server clock (${age.toFixed(2)} s old)`); if (!(Math.abs(age) < 60)) process.exitCode = 1
await db.exec(`reset role`)
await db.exec(`alter table guestbook_entries disable trigger guestbook_guard`)
await db.exec(`insert into guestbook_entries(homestead_id,author_name,message,created_at) values('${hid}','v','trigger-off control row','2999-01-01')`)
await db.exec(`alter table guestbook_entries enable trigger guestbook_guard`)
await db.exec(`insert into guestbook_entries(homestead_id,author_name,message,created_at) values('${hid}','v','trigger forces the clock','2999-01-01')`)
const forced = (await db.query(`select created_at < now() + interval '1 minute' ok from guestbook_entries where message='trigger forces the clock'`)).rows[0].ok
console.log(forced ? 'PASS' : 'FAIL', 'fixes: trigger overrides created_at even for a privileged insert'); if (!forced) process.exitCode = 1
// 3. limiter takes an advisory lock per scope (PGlite is one connection, so the lock is checked in the function bodies, not raced)
for (const fn of ['hs_rate_check', 'guestbook_guard']) {
  const src = (await db.query(`select prosrc from pg_proc where proname='${fn}'`)).rows[0].prosrc
  const ok = /pg_advisory_xact_lock/.test(src) && src.indexOf('pg_advisory_xact_lock') < src.search(/select count/)
  console.log(ok ? 'PASS' : 'FAIL', `fixes: ${fn} locks its scope before counting`); if (!ok) process.exitCode = 1
}
await db.exec(`reset role`)
let lk = 0
for (let i = 0; i < 8; i++) { try { await db.query(`select hs_rate_check('lockscope','probe',5,50)`); lk++ } catch { /* limit */ } }
console.log(lk === 5 ? 'PASS' : 'FAIL', `fixes: limiter still enforces its cap with the lock (${lk} of 8 accepted, cap 5)`); if (lk !== 5) process.exitCode = 1
// 4. bulletin needs a published page
await db.exec(`update homesteads set published = false where id = '${other}'`)
await db.exec(`set role anon`)
await t('fixes: unpublished page cannot set bulletin', `select set_bulletin('${other}','tok2','Sneaky note from a draft page')`, 'err')
await t('fixes: wrong token still rejected', `select set_bulletin('${hid}','nope','Hello neighbours, hi')`, 'err')
await t('fixes: published owner can still set bulletin', `select set_bulletin('${hid}','tok','Open mic on Friday night')`)
await db.exec(`reset role`)
// 5. stats unchanged in shape and counts
await db.exec(`set role anon`)
const st2 = (await db.query(`select * from community_stats()`)).rows
const mine2 = st2.find((r) => r.homestead_id === hid)
const st2ok = mine2 && Number(mine2.entries) === 3 && Number(mine2.stamps) >= 2 && !st2.some((r) => r.homestead_id === other)
console.log(st2ok ? 'PASS' : 'FAIL', 'fixes: community_stats counts per page, published only', JSON.stringify(mine2)); if (!st2ok) process.exitCode = 1
await db.exec(`reset role`)

// ---- seed guestbook and bulletin clearing (20250107000001) ----
const sg = fs.readFileSync(dir + '20250107000001_seed_guestbook.sql', 'utf8')
await db.exec(sg)
await db.exec(sg) // idempotent
await db.exec(`delete from guestbook_entries; delete from guestbook_rate_events`)
await db.exec(`set role anon`)
// the call supabaseRepo.ensureSeeded makes: same argument shape as its rpc('seed_guestbook_entries', { entries })
const SE = (n, home, ago) => ({ id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`, homestead_id: home, author_name: 'Sample ' + n, message: 'sample entry number ' + n, created_at: new Date(Date.now() - ago * 60000).toISOString() })
const seedEntries = [...Array(12)].map((_, i) => SE(i + 1, seed, 60 * (i + 1))).concat([SE(50, hid, 5)])
await t('seed gb: anon can call the seeding rpc', `select seed_guestbook_entries($j$${JSON.stringify(seedEntries)}$j$::jsonb)`)
await db.exec(`reset role`)
const seeded = (await db.query(`select count(*)::int n, min(created_at) lo, max(created_at) hi from guestbook_entries where homestead_id='${seed}'`)).rows[0]
const seedOk = seeded.n === 12 && (Date.now() - new Date(seeded.hi).getTime()) > 50 * 60000
console.log(seedOk ? 'PASS' : 'FAIL', `seed gb: 12 entries on the unowned page (over the 10 per 10 min cap), seed dates kept (${seeded.n} rows)`); if (!seedOk) process.exitCode = 1
const ownedSeeded = (await db.query(`select count(*)::int n from guestbook_entries where homestead_id='${hid}'`)).rows[0].n
console.log(ownedSeeded === 0 ? 'PASS' : 'FAIL', 'seed gb: a page with an owner token is never seeded'); if (ownedSeeded !== 0) process.exitCode = 1
const evs = (await db.query(`select count(*)::int n from guestbook_rate_events where homestead_id='${seed}'`)).rows[0].n
console.log(evs === 0 ? 'PASS' : 'FAIL', 'seed gb: seeding does not use the visitor quota'); if (evs !== 0) process.exitCode = 1
await db.exec(`set role anon`)
await t('seed gb: second call is a no-op', `select seed_guestbook_entries($j$${JSON.stringify([SE(60, seed, 3)])}$j$::jsonb)`)
await t('seed gb: bad payload rejected', `select seed_guestbook_entries('{"a":1}'::jsonb)`, 'err')
await t('seed gb: direct insert still cannot set created_at', `insert into guestbook_entries(homestead_id,author_name,message,created_at) values('${seed}','v','from the future again',$$2999-01-01$$)`, 'err')
await db.exec(`reset role`)
const after = (await db.query(`select count(*)::int n from guestbook_entries where homestead_id='${seed}'`)).rows[0].n
console.log(after === 12 ? 'PASS' : 'FAIL', 'seed gb: pages that already have entries are left alone'); if (after !== 12) process.exitCode = 1
// the visitor path is unchanged after the guard rewrite
await db.exec(`set role anon`)
await t('seed gb: visitor signature still works', `insert into guestbook_entries(homestead_id,author_name,message) values('${seed}','v','a visitor after seeding')`)
await t('seed gb: spam still rejected', `insert into guestbook_entries(homestead_id,author_name,message) values('${seed}','v','buy cheap pills http://a.example http://b.example http://c.example')`, 'err')
await db.exec(`reset role`)
const vis = (await db.query(`select extract(epoch from (now() - created_at))::float a from guestbook_entries where message='a visitor after seeding'`)).rows[0].a
console.log(Math.abs(vis) < 60 ? 'PASS' : 'FAIL', 'seed gb: visitor created_at is still the server clock'); if (!(Math.abs(vis) < 60)) process.exitCode = 1
// bulletin: owner of an unpublished page can clear but not set
await db.exec(`set role anon`)
await t('bulletin: published owner sets a note', `select set_bulletin('${hid}','tok','Note to be cleared later')`)
await db.exec(`reset role`)
await db.exec(`update homesteads set published = false where id = '${hid}'`)
await db.exec(`set role anon`)
await t('bulletin: unpublished owner cannot set', `select set_bulletin('${hid}','tok','Draft page note here')`, 'err')
await t('bulletin: unpublished owner can clear', `select set_bulletin('${hid}','tok','')`)
await t('bulletin: wrong token cannot clear', `select set_bulletin('${hid}','nope','')`, 'err')
await db.exec(`reset role`)
const left = (await db.query(`select count(*)::int n from neighbourhood_bulletins where neighbourhood_slug='soho'`)).rows[0].n
console.log(left === 0 ? 'PASS' : 'FAIL', 'bulletin: note is gone after the unpublished owner cleared it'); if (left !== 0) process.exitCode = 1
await db.exec(`update homesteads set published = true where id = '${hid}'`)
// stats cost: a few thousand published pages answer in well under a second
await db.exec(`insert into homesteads(neighbourhood_slug,name,published) select 'soho','bulk-'||g,true from generate_series(1,3000) g`)
await db.exec(`insert into guestbook_entries(homestead_id,author_name,message) select id,'x','bulk entry hello there' from homesteads where name like 'bulk-%' limit 3000`)
const t0 = Date.now()
const bulk = (await db.query(`select count(*)::int n from community_stats()`)).rows[0].n
const ms = Date.now() - t0
console.log(bulk >= 3000 && ms < 3000 ? 'PASS' : 'FAIL', `fixes: community_stats over ${bulk} published pages took ${ms} ms`); if (!(bulk >= 3000 && ms < 3000)) process.exitCode = 1

// ---- server hardening and attacker tests (20250108000001) ----
// Every write path is attacked by three callers: anon with no token, anon with a wrong token, and anon holding the
// valid token of a DIFFERENT page. Each call must be rejected or change nothing, and a snapshot of every table the
// victim page touches (including the hash column, read as the owner role) must be identical afterwards.
const hd = fs.readFileSync(dir + '20250108000001_server_hardening.sql', 'utf8')
await db.exec(hd)
await db.exec(hd) // idempotent
await db.exec(`reset role`)
await db.exec(`delete from guestbook_entries; delete from guestbook_rate_events; delete from community_rate_events; delete from neighbourhood_bulletins; delete from page_stamps; delete from page_views`)
await db.exec(`delete from homesteads where name like 'bulk-%'`)
await db.exec(`update homesteads set published = true where id in ('${hid}','${other}')`)
const VE = '00000000-0000-4000-8000-0000000000d1'
await db.exec(`insert into guestbook_entries(id,homestead_id,author_name,message) values('${VE}','${hid}','visitor','a real entry the owner wants to keep')`)
await db.exec(`insert into page_views values('${hid}', 41)`)
const hashOf = async (s) => (await db.query(`select encode(sha256(convert_to('${s}','utf8')),'hex') h`)).rows[0].h
const snap = async () => {
  await db.exec(`reset role`)
  const r = (await db.query(`select md5(
    coalesce((select jsonb_agg(x order by id)::text from homesteads x), '') ||
    coalesce((select jsonb_agg(x order by id)::text from guestbook_entries x), '') ||
    coalesce((select jsonb_agg(x order by homestead_id)::text from page_views x), '') ||
    coalesce((select jsonb_agg(x order by entry_id, stamp)::text from entry_reactions x), '') ||
    coalesce((select jsonb_agg(x order by homestead_id, stamper)::text from page_stamps x), '') ||
    coalesce((select jsonb_agg(x order by neighbourhood_slug)::text from neighbourhood_bulletins x), '')) s`)).rows[0].s
  await db.exec(`set role anon`)
  return r
}
await db.exec(`set role anon`)
const ATTACKERS = [['no token', 'null'], ['wrong token', `'nope'`], ['token of another page', `'tok2'`]]
const NEWHASH = 'a'.repeat(64)
/** Each attacker calls the path; the call must error (or, when `quiet`, may return) and leave the victim untouched. */
const attackPath = async (label, mk, { quiet = false } = {}) => {
  for (const [who, tk] of ATTACKERS) {
    const before = await snap()
    let r = 'ok'; try { await db.query(mk(tk)) } catch (e) { r = 'err: ' + e.message }
    const after = await snap()
    const pass = (quiet || r.startsWith('err')) && before === after
    console.log(pass ? 'PASS' : 'FAIL', `attack ${label} as ${who}${pass ? '' : ` (${r}; victim ${before === after ? 'unchanged' : 'CHANGED'})`}`)
    if (!pass) process.exitCode = 1
  }
}
await attackPath('update_homestead', (tk) => `select update_homestead('${hid}',${tk},'pwned','{}','[]',false)`)
await attackPath('delete_guestbook_entry', (tk) => `select delete_guestbook_entry('${VE}',${tk})`)
await attackPath('set_entry_flags', (tk) => `select set_entry_flags('${VE}',${tk},true,true,true)`)
await attackPath('reply_to_entry', (tk) => `select reply_to_entry('${VE}',${tk},'pwned reply')`)
await attackPath('list_guestbook_owner', (tk) => `select * from list_guestbook_owner('${hid}',${tk})`)
await attackPath('set_bulletin', (tk) => `select set_bulletin('${hid}',${tk},'pwned bulletin text')`)
await attackPath('rotate_edit_token', (tk) => `select rotate_edit_token('${hid}',${tk},'${NEWHASH}')`)
await attackPath('check_edit_token (answers false, changes nothing)', (tk) => `select check_edit_token('${hid}',${tk})`, { quiet: true })
for (const [who, tk] of ATTACKERS) {
  const ok = (await db.query(`select check_edit_token('${hid}',${tk}) ok`)).rows[0].ok
  console.log(ok === false ? 'PASS' : 'FAIL', `attack check_edit_token answers false as ${who}`); if (ok !== false) process.exitCode = 1
}
// direct table access: nothing writable, no hash
const direct = [
  ['update homesteads', `update homesteads set title='pwned'`], ['update homesteads hash', `update homesteads set edit_token_hash='${NEWHASH}'`],
  ['delete homesteads', `delete from homesteads`], ['read hash', `select edit_token_hash from homesteads`],
  ['read hash via filter', `select id from homesteads where edit_token_hash is not null`],
  ['update guestbook', `update guestbook_entries set message='pwned entry text'`], ['delete guestbook', `delete from guestbook_entries`],
  ['insert page_views', `insert into page_views values('${other}', 9999)`], ['update page_views', `update page_views set count = 0`],
  ['delete page_views', `delete from page_views`], ['insert entry_reactions', `insert into entry_reactions values('${VE}','star',9999)`],
  ['update entry_reactions', `update entry_reactions set count = 9999`], ['delete entry_reactions', `delete from entry_reactions`],
  ['insert page_stamps', `insert into page_stamps(homestead_id,stamper,stamp) values('${hid}','x','star')`],
  ['update page_stamps', `update page_stamps set stamp='skull'`], ['delete page_stamps', `delete from page_stamps`],
  ['insert bulletin', `insert into neighbourhood_bulletins(neighbourhood_slug,note) values('soho','pwned')`],
  ['update bulletin', `update neighbourhood_bulletins set note='pwned'`], ['delete bulletin', `delete from neighbourhood_bulletins`],
  ['guestbook insert hidden flag', `insert into guestbook_entries(homestead_id,author_name,message,hidden) values('${hid}','v','sneaky hidden entry',true)`],
  ['guestbook insert reply', `insert into guestbook_entries(homestead_id,author_name,message,reply) values('${hid}','v','sneaky reply entry',$$x$$)`],
  ['guestbook insert id', `insert into guestbook_entries(id,homestead_id,author_name,message) values('${VE}','${hid}','v','overwrite attempt here')`],
  ['read rate events', `select * from community_rate_events`], ['write rate events', `delete from community_rate_events`],
  ['write guestbook rate events', `delete from guestbook_rate_events`], ['call token matcher', `select hs_token_matches('${hid}','tok')`],
  ['call homesteads trigger fn', `select homesteads_guard()`],
]
for (const [n, q] of direct) {
  const before = await snap()
  let r = 'ok'; try { await db.query(q) } catch (e) { r = 'err' }
  const after = await snap()
  const pass = r === 'err' && before === after
  console.log(pass ? 'PASS' : 'FAIL', `direct: ${n} denied, victim unchanged`); if (!pass) process.exitCode = 1
}
// homesteads insert: each of these used to be accepted
const freshName = (() => { let i = 0; return () => `atk-${++i}-page` })()
const hs = (cols, vals) => `insert into homesteads(neighbourhood_slug,name,${cols}) values('heartland','${freshName()}',${vals})`
const insertErr = async (n, q) => {
  const before = await snap()
  let r = 'ok'; try { await db.query(q) } catch (e) { r = 'err' }
  const pass = r === 'err' && before === (await snap()); console.log(pass ? 'PASS' : 'FAIL', `claim: ${n} rejected`); if (!pass) process.exitCode = 1
}
await insertErr('no edit key hash', hs('title', `'no hash'`))
await insertErr('null edit key hash', hs('edit_token_hash', 'null'))
await insertErr('malformed hash', hs('edit_token_hash', `'abc'`))
await insertErr('upper-case hash', hs('edit_token_hash', `'${'A'.repeat(64)}'`))
await insertErr('blocks that are not an array', hs('edit_token_hash,blocks', `'${NEWHASH}','{}'::jsonb`))
await insertErr('theme that is not an object', hs('edit_token_hash,theme', `'${NEWHASH}','[]'::jsonb`))
await insertErr('600 kB of blocks', hs('edit_token_hash,blocks', `'${NEWHASH}',(select jsonb_agg(repeat('x',100)) from generate_series(1,6000))`))
await insertErr('title over 120 characters', hs('edit_token_hash,title', `'${NEWHASH}',repeat('t',121)`))
await insertErr('somebody else\'s page id', `insert into homesteads(id,neighbourhood_slug,name,edit_token_hash) values('${hid}','heartland','${freshName()}','${NEWHASH}')`)
await insertErr('reserved name', `insert into homesteads(neighbourhood_slug,name,edit_token_hash) values('heartland','admin','${NEWHASH}')`)
// a claim with a future created_at is accepted but the date is the server clock
await t('claim: valid claim accepted', `insert into homesteads(id,neighbourhood_slug,name,edit_token_hash,created_at,published) values('00000000-0000-4000-8000-0000000000c1','heartland','future-page','${await hashOf('r1')}','2999-01-01',true)`)
const claimed = (await db.query(`select created_at < now() + interval '1 minute' ok from homesteads where name='future-page'`)).rows[0]
console.log(claimed?.ok ? 'PASS' : 'FAIL', 'claim: created_at is the server clock, not the client value'); if (!claimed?.ok) process.exitCode = 1
// claim flood: 30 per neighbourhood per 10 minutes
await db.exec(`reset role`); await db.exec(`delete from community_rate_events where kind='claim'`); await db.exec(`set role anon`)
let claims = 0
for (let i = 0; i < 40; i++) { try { await db.query(`insert into homesteads(neighbourhood_slug,name,edit_token_hash) values('motorcity','flood-${i}-pg','${NEWHASH}')`); claims++ } catch { /* limit */ } }
console.log(claims === 30 ? 'PASS' : 'FAIL', `claim: flood limited per neighbourhood (${claims} of 40 accepted, cap 30 per 10 min)`); if (claims !== 30) process.exitCode = 1
await db.exec(`reset role`); await db.exec(`delete from homesteads where name like 'flood-%'; delete from community_rate_events where kind='claim'`); await db.exec(`set role anon`)

// seed functions: only the five sample pages, never a page that someone else made
await db.exec(`reset role`)
const GHOST = '00000000-0000-4000-8000-0000000000f1'
await db.exec(`insert into homesteads(id,neighbourhood_slug,name) values('${GHOST}','soho','ghost-page')`) // token-less, not a sample (owner role bypasses RLS)
await db.exec(`set role anon`)
{
  const before = await snap()
  await db.query(`select seed_page_views('${GHOST}', 9999)`)
  const after = await snap()
  console.log(before === after ? 'PASS' : 'FAIL', 'attack seed_page_views on a token-less page that is not a sample: no effect'); if (before !== after) process.exitCode = 1
  await db.query(`select seed_page_views('${hid}', 9999)`)
  console.log((await snap()) === before ? 'PASS' : 'FAIL', 'attack seed_page_views on an owned page: no effect'); if ((await snap()) !== before) process.exitCode = 1
  await db.query(`select seed_guestbook_entries($j$${JSON.stringify([{ id: '00000000-0000-4000-8000-000000000a01', homestead_id: GHOST, author_name: 'spam', message: 'seeded onto a page that is not a sample', created_at: '2020-01-01T00:00:00Z' }])}$j$::jsonb)`)
  console.log((await snap()) === before ? 'PASS' : 'FAIL', 'attack seed_guestbook_entries on a token-less page that is not a sample: no effect'); if ((await snap()) !== before) process.exitCode = 1
  await db.query(`select seed_guestbook_entries($j$${JSON.stringify([{ id: '00000000-0000-4000-8000-000000000a02', homestead_id: hid, author_name: 'spam', message: 'seeded onto an owned page', created_at: '2020-01-01T00:00:00Z' }])}$j$::jsonb)`)
  console.log((await snap()) === before ? 'PASS' : 'FAIL', 'attack seed_guestbook_entries on an owned page: no effect'); if ((await snap()) !== before) process.exitCode = 1
  await t('attack seed_guestbook_entries: 101 entries rejected', `select seed_guestbook_entries($j$${JSON.stringify([...Array(101)].map((_, i) => ({ id: `00000000-0000-4000-8000-0000000b${String(i).padStart(4, '0')}`, homestead_id: GHOST, author_name: 'a', message: 'b', created_at: '2020-01-01T00:00:00Z' })))}$j$::jsonb)`, 'err')
  // a sample page still seeds (the legitimate path)
  await db.exec(`reset role`)
  await db.exec(`delete from guestbook_entries where homestead_id='${seed}'; delete from page_views where homestead_id='${seed}'`)
  await db.exec(`set role anon`)
  await db.query(`select seed_page_views('${seed}', 777)`)
  await db.query(`select seed_guestbook_entries($j$${JSON.stringify([{ id: '00000000-0000-4000-8000-000000000a03', homestead_id: seed, author_name: 'Sample', message: 'a legitimate sample entry', created_at: '2020-01-01T00:00:00Z' }])}$j$::jsonb)`)
  await db.exec(`reset role`)
  const sv = (await db.query(`select (select count from page_views where homestead_id='${seed}') v, (select count(*)::int from guestbook_entries where homestead_id='${seed}') e`)).rows[0]
  const sOk = Number(sv.v) === 777 && sv.e === 1
  console.log(sOk ? 'PASS' : 'FAIL', 'seed: the sample page still seeds its counter and guestbook', JSON.stringify(sv)); if (!sOk) process.exitCode = 1
  await db.exec(`set role anon`)
}

// increment_page_views: capped per page, never errors for a real page, cannot touch a page that does not exist
{
  await db.exec(`reset role`); await db.exec(`delete from community_rate_events where kind='view'`)
  const base = Number((await db.query(`select count from page_views where homestead_id='${hid}'`)).rows[0].count)
  await db.exec(`set role anon`)
  let last = base, errs = 0
  for (let i = 0; i < 80; i++) { try { last = Number((await db.query(`select increment_page_views('${hid}') n`)).rows[0].n) } catch { errs++ } }
  const ok = last === base + 60 && errs === 0
  console.log(ok ? 'PASS' : 'FAIL', `views: 80 calls add at most 60 per 10 min and never error (${base} -> ${last}, ${errs} errors)`); if (!ok) process.exitCode = 1
  await t('views: unknown page rejected', `select increment_page_views('00000000-0000-4000-8000-0000000000fe')`, 'err')
  await db.exec(`reset role`); await db.exec(`delete from community_rate_events where kind='view'`); await db.exec(`set role anon`)
}

// open anonymous paths cannot reach hidden or missing targets
await t('attack react to a missing entry', `select react_to_entry('00000000-0000-4000-8000-0000000000fe','star')`, 'err')
await t('attack guestbook insert on a missing page', `insert into guestbook_entries(homestead_id,author_name,message) values('00000000-0000-4000-8000-0000000000fe','v','nobody lives here')`, 'err')
await db.exec(`reset role`); await db.exec(`update homesteads set published=false where id='${other}'`); await db.exec(`set role anon`)
await t('attack stamp an unpublished page', `select stamp_page('${other}','Wanderer','star')`, 'err')
await db.exec(`reset role`); await db.exec(`update homesteads set published=true where id='${other}'`); await db.exec(`set role anon`)

// update_homestead shape and size with the valid token
await t('update: blocks that are not an array rejected', `select update_homestead('${hid}','tok','t','{}','{}'::jsonb,true)`, 'err')
await t('update: theme that is not an object rejected', `select update_homestead('${hid}','tok','t','[]'::jsonb,'[]',true)`, 'err')
await t('update: 600 kB rejected', `select update_homestead('${hid}','tok','t','{}',(select jsonb_agg(repeat('x',100)) from generate_series(1,6000)),true)`, 'err')
await t('update: owner can still save', `select update_homestead('${hid}','tok','Still mine','{}','[]',true)`)

// key rotation: the page was claimed by anon above with key r1
const RID = '00000000-0000-4000-8000-0000000000c1'
const R2 = await hashOf('r2')
const rot = async (n, q, exp) => t(n, q, exp)
await rot('rotate: wrong key rejected', `select rotate_edit_token('${RID}','nope','${R2}')`, 'err')
await rot('rotate: key of another page rejected', `select rotate_edit_token('${RID}','tok2','${R2}')`, 'err')
await rot('rotate: no key rejected', `select rotate_edit_token('${RID}',null,'${R2}')`, 'err')
await rot('rotate: malformed new hash rejected', `select rotate_edit_token('${RID}','r1','not-a-hash')`, 'err')
await rot('rotate: upper-case new hash rejected', `select rotate_edit_token('${RID}','r1','${'A'.repeat(64)}')`, 'err')
await rot('rotate: null new hash rejected', `select rotate_edit_token('${RID}','r1',null)`, 'err')
await keyIs('rotate: old key still valid after failed attempts', `select check_edit_token('${RID}','r1') ok`, true)
await rot('rotate: current key accepted', `select rotate_edit_token('${RID}','r1','${R2}')`)
await keyIs('rotate: old key is revoked', `select check_edit_token('${RID}','r1') ok`, false)
await keyIs('rotate: new key is accepted', `select check_edit_token('${RID}','r2') ok`, true)
await rot('rotate: old key cannot save', `select update_homestead('${RID}','r1','x','{}','[]',true)`, 'err')
await rot('rotate: old key cannot rotate again', `select rotate_edit_token('${RID}','r1','${await hashOf('r3')}')`, 'err')
await rot('rotate: new key can save', `select update_homestead('${RID}','r2','Rotated','{}','[]',true)`)
await rot('rotate: new key can rotate again', `select rotate_edit_token('${RID}','r2','${await hashOf('r3')}')`)
await rot('rotate: unknown page rejected', `select rotate_edit_token('00000000-0000-4000-8000-0000000000fe','r3','${R2}')`, 'err')
await rot('rotate: other pages untouched (victim key still works)', `select update_homestead('${hid}','tok','Still mine','{}','[]',true)`)
await db.exec(`reset role`)
const hashes = (await db.query(`select (select edit_token_hash from homesteads where id='${RID}') r, (select edit_token_hash from homesteads where id='${hid}') v`)).rows[0]
const hOk = hashes.r === await hashOf('r3') && hashes.v === await hashOf('tok')
console.log(hOk ? 'PASS' : 'FAIL', 'rotate: only the rotated page changed hash'); if (!hOk) process.exitCode = 1

// ---- sample ids cannot be squatted (review: sample-id squatting) ----
// These fail if the policy exception "or hs_is_sample(id)" or the trigger bypass comes back.
const SAMPLE_IDS = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`)
await db.exec(`reset role`)
{
  const have = (await db.query(`select count(*)::int n from homesteads where id in (${SAMPLE_IDS.map((i) => `'${i}'`).join(',')}) and published`)).rows[0].n
  console.log(have === 5 ? 'PASS' : 'FAIL', `samples: the migration created all 5 sample pages (${have})`); if (have !== 5) process.exitCode = 1
  const hashed = (await db.query(`select count(*)::int n from homesteads where id in (${SAMPLE_IDS.map((i) => `'${i}'`).join(',')}) and edit_token_hash is null`)).rows[0].n
  console.log(hashed === 3 ? 'PASS' : 'FAIL', `samples: sample pages are token-less (${hashed} of 5; id ...0001 was claimed with a key earlier in this script and id ...0005 was recreated by a test)`); if (hashed !== 3) process.exitCode = 1
}
await db.exec(`set role anon`)
await expectErr('samples: anon insert of a sample id with a null hash rejected (free id)', `insert into homesteads(id,neighbourhood_slug,name) values('00000000-0000-4000-8000-0000000000f5','soho','squat-free')`, /row-level security|violates/)
await db.exec(`reset role`); await db.exec(`delete from homesteads where id='${SAMPLE_IDS[4]}'`); await db.exec(`set role anon`)
await expectErr('samples: anon insert of a DELETED sample id with a null hash rejected', `insert into homesteads(id,neighbourhood_slug,name,title,blocks) values('${SAMPLE_IDS[4]}','soho','squatter','owned by nobody','[]')`, /row-level security|violates/)
await expectErr('samples: anon insert of a deleted sample id with an explicit null hash rejected', `insert into homesteads(id,neighbourhood_slug,name,edit_token_hash) values('${SAMPLE_IDS[4]}','soho','squatter2',null)`, /row-level security|violates/)
await db.exec(`reset role`)
{
  const n = (await db.query(`select count(*)::int n from homesteads where id='${SAMPLE_IDS[4]}'`)).rows[0].n
  console.log(n === 0 ? 'PASS' : 'FAIL', 'samples: no squatter row exists after the rejected inserts'); if (n !== 0) process.exitCode = 1
}
// A sample id inserted by anon WITH a key is an ordinary claim: owned by that visitor, rate limited, server clock.
await db.exec(`set role anon`)
await t('samples: a deleted sample id can only be claimed with a key', `insert into homesteads(id,neighbourhood_slug,name,edit_token_hash,created_at) values('${SAMPLE_IDS[4]}','soho','keyed-sample','${NEWHASH}','2001-01-01')`)
await db.exec(`reset role`)
{
  const r = (await db.query(`select created_at > now() - interval '1 minute' fresh from homesteads where id='${SAMPLE_IDS[4]}'`)).rows[0]
  console.log(r.fresh ? 'PASS' : 'FAIL', 'samples: created_at override applies to sample ids too (no trigger bypass)'); if (!r.fresh) process.exitCode = 1
}

// Re-running the migration on a database where a sample id was squatted before it shipped resets the squatter.
await db.exec(`delete from homesteads where id='${SAMPLE_IDS[4]}'; alter table homesteads disable trigger homesteads_guard`)
await db.exec(`insert into homesteads(id,neighbourhood_slug,name,title,blocks) values('${SAMPLE_IDS[4]}','soho','squatter3','junk','[{"id":"x","type":"text"}]')`)
await db.exec(`alter table homesteads enable trigger homesteads_guard`)
await db.exec(hd)
{
  const r = (await db.query(`select name, title, edit_token_hash from homesteads where id='${SAMPLE_IDS[4]}'`)).rows[0]
  const ok = r.name !== 'squatter3' && r.title !== 'junk' && r.edit_token_hash === null
  console.log(ok ? 'PASS' : 'FAIL', `samples: migration resets a squatted token-less sample id (${r.name})`); if (!ok) process.exitCode = 1
  const owned = (await db.query(`select name from homesteads where id='${hid}'`)).rows[0]
  console.log(owned.name === 'mine' ? 'PASS' : 'FAIL', 'samples: migration never touches a sample id that has a key'); if (owned.name !== 'mine') process.exitCode = 1
}

// An old oversized row must not abort the migration (constraint is added NOT VALID, then validated if it can be).
await db.exec(`alter table homesteads drop constraint homesteads_shape`)
await db.exec(`insert into homesteads(id,neighbourhood_slug,name,edit_token_hash,blocks) values('00000000-0000-4000-8000-0000000000e1','heartland','old-huge-row','${NEWHASH}',(select jsonb_agg(repeat('x',100)) from generate_series(1,6000)))`)
let migOk = true; try { await db.exec(hd) } catch (e) { migOk = false; console.log(e.message) }
console.log(migOk ? 'PASS' : 'FAIL', 'migration: an existing oversized row does not abort it'); if (!migOk) process.exitCode = 1
{
  const v = (await db.query(`select convalidated v from pg_constraint where conname='homesteads_shape'`)).rows[0]
  console.log(v && v.v === false ? 'PASS' : 'FAIL', 'migration: constraint stays NOT VALID while a bad row exists, and is enforced for new writes'); if (!(v && v.v === false)) process.exitCode = 1
  await db.exec(`set role anon`)
  await expectErr('migration: new oversized claim still rejected', `insert into homesteads(neighbourhood_slug,name,edit_token_hash,blocks) values('heartland','new-huge-row','${NEWHASH}',(select jsonb_agg(repeat('x',100)) from generate_series(1,6000)))`, /homesteads_shape|violates/)
  await db.exec(`reset role`)
}
await db.exec(`delete from homesteads where id='00000000-0000-4000-8000-0000000000e1'`)
await db.exec(hd)
{
  const v = (await db.query(`select convalidated v from pg_constraint where conname='homesteads_shape'`)).rows[0]
  console.log(v.v ? 'PASS' : 'FAIL', 'migration: constraint is validated once the bad row is gone'); if (!v.v) process.exitCode = 1
}

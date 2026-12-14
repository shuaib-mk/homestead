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
let checks = 3 // the right, wrong and empty token calls above already used 3 of the page's quota
for (let i = 0; i < 10; i++) { try { await db.query(`select check_edit_token('${hid}','guess${i}')`); checks++ } catch { /* limit */ } }
console.log(checks === 10 ? 'PASS' : 'FAIL', `edit key: check rate limit (${checks} answered, cap 10 per 10 min)`); if (checks !== 10) process.exitCode = 1
await expectErr('edit key: over quota rejected', `select check_edit_token('${hid}','tok')`, /try again later/)
await db.exec(`reset role`)

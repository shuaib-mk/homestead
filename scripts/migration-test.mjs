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

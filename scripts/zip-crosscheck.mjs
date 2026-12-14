// Checks archives from src/lib/zip.ts with an independent reader (Python's standard zipfile module) and checks
// that our reader opens a store-only zip written by Python. Needs only python3. Run: node scripts/zip-crosscheck.mjs (Node 22.18+ loads the .ts import directly)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { unzip, zip } from '../src/lib/zip.ts'

const file = path.join(os.tmpdir(), `hs-zip-${process.pid}.zip`)
let bad = 0
const check = (ok, name, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : detail); if (!ok) bad++ }

const bin = new Uint8Array(70_000).map((_, i) => (i * 31) % 251)
fs.writeFileSync(file, zip([{ name: 'index.html', data: '<p>héllo ✓</p>' }, { name: 'homestead.json', data: '{"a":1}' }, { name: 'img/b.bin', data: bin }]))
const out = execFileSync('python3', ['-c', `
import zipfile,sys,json
z=zipfile.ZipFile(sys.argv[1])
print(json.dumps({'bad':z.testzip(),'names':z.namelist(),'html':z.read('index.html').decode('utf8'),'bin':len(z.read('img/b.bin')),'stored':all(i.compress_type==0 for i in z.infolist())}))`, file]).toString()
const r = JSON.parse(out)
check(r.bad === null, 'python zipfile: every CRC good')
check(JSON.stringify(r.names) === '["index.html","homestead.json","img/b.bin"]', 'python zipfile: names', r.names)
check(r.html === '<p>héllo ✓</p>', 'python zipfile: UTF-8 content', r.html)
check(r.bin === 70_000 && r.stored, 'python zipfile: binary size and store method')

execFileSync('python3', ['-c', `
import zipfile,sys
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_STORED) as z:
  z.writestr('homestead.json','{"from":"python"}'); z.writestr('dir/','')`, file])
const back = unzip(new Uint8Array(fs.readFileSync(file)))
check(back.ok && new TextDecoder().decode(back.files.get('homestead.json')) === '{"from":"python"}', 'our reader opens a Python-written zip')
execFileSync('python3', ['-c', `
import zipfile,sys
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z: z.writestr('a.txt','x'*1000)`, file])
const def = unzip(new Uint8Array(fs.readFileSync(file)))
check(!def.ok && /compressed by another program/.test(def.error), 'compressed zip refused in plain words')
fs.unlinkSync(file)
process.exit(bad ? 1 : 0)

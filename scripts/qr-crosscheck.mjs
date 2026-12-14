// Cross-checks src/lib/qr.ts against two independent implementations in Python:
//   1. the `qrcode` library builds the same version, level and mask; the matrices must match module for module;
//   2. OpenCV's QR detector must decode our matrix back to the input text (tried at a few pixel scales).
// Not part of CI because it needs Python packages. Run:
//   pip install --target /tmp/pylib qrcode opencv-python-headless numpy
//   PYTHONPATH=/tmp/pylib node scripts/qr-crosscheck.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { qrMatrix } from '../src/lib/qr.ts'

const tmp = path.join(os.tmpdir(), 'hs-qr.json')
const PY = `
import json,sys,cv2,numpy as np,qrcode
from qrcode.constants import ERROR_CORRECT_L, ERROR_CORRECT_M
m=json.load(open(sys.argv[1])); lvl=sys.argv[2]; text=sys.argv[3]; n=len(m)
ref=False
for mask in range(8):
  q=qrcode.QRCode(version=(n-17)//4,error_correction={'L':ERROR_CORRECT_L,'M':ERROR_CORRECT_M}[lvl],border=0,mask_pattern=mask)
  q.add_data(qrcode.util.QRData(text.encode(),mode=qrcode.util.MODE_8BIT_BYTE)); q.make(fit=False)
  if [[bool(x) for x in r] for r in q.modules]==m: ref=True
dec=False
for s in range(3,16):
  img=np.full(((n+8)*s,)*2,255,np.uint8)
  for r in range(n):
    for c in range(n):
      if m[r][c]: img[(r+4)*s:(r+5)*s,(c+4)*s:(c+5)*s]=0
  if cv2.QRCodeDetector().detectAndDecode(img)[0]==text: dec=True; break
print(json.dumps({'ref':ref,'decoded':dec}))`
const cases = ['A', 'hello world', 'https://homestead.test/soho/tester', 'hs:soho/tester:' + 'ab12'.repeat(16), 'x'.repeat(100), 'Ünï ✓ ' + 'y'.repeat(150), 'z'.repeat(213)]
for (const level of ['L', 'M']) for (const text of cases) {
  const m = qrMatrix(text, level)
  if (!m) { console.log('SKIP (too long)', level, text.length); continue }
  fs.writeFileSync(tmp, JSON.stringify(m))
  const r = JSON.parse(execFileSync('python3', ['-c', PY, tmp, level, text]).toString())
  const ok = r.ref && r.decoded
  console.log(ok ? 'PASS' : 'FAIL', level, `${text.length} chars, version ${(m.length - 17) / 4}`, JSON.stringify(r))
  if (!ok) process.exitCode = 1
}

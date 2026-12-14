import { qrMatrix } from '../../lib/qr'

/** A QR code drawn by our own generator (lib/qr.ts). Black on white with a quiet zone, as scanners expect. */
export default function QrCode({ text, label, size = 220 }: { text: string; label: string; size?: number }) {
  const m = qrMatrix(text, 'M')
  if (!m) return <p className="text-sm">That is too long to fit in a QR code.</p>
  const n = m.length + 8
  let d = ''
  m.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + 4} ${r + 4}h1v1h-1z` }))
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges" className="block max-w-full rounded-chunk border-[3px] border-ink bg-white">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}

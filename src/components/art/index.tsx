import type { SVGProps } from 'react'
import type { NeighbourhoodSlug } from '../../types'

/**
 * Lean inline SVG art. Everything uses currentColor or CSS variables (--art-1..3, --color-ink)
 * so one component serves every neighbourhood. Decorative by default (aria-hidden).
 */
type P = Omit<SVGProps<SVGSVGElement>, 'viewBox' | 'children'> & { title?: string }

function Svg({ title, children, viewBox, ...rest }: P & { viewBox: string; children: React.ReactNode }) {
  return (
    <svg viewBox={viewBox} xmlns="http://www.w3.org/2000/svg" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}
      aria-label={title} focusable="false" preserveAspectRatio="xMidYMax slice" {...rest}>
      {children}
    </svg>
  )
}

const S = { stroke: 'var(--color-ink)', strokeWidth: 3, strokeLinejoin: 'miter' as const }
const a1 = 'var(--art-1, var(--color-sun))'
const a2 = 'var(--art-2, var(--color-sky))'
const a3 = 'var(--art-3, var(--color-brick))'

/** One skyline per neighbourhood, 240x80, ground line at the bottom. */
const SKY: Record<NeighbourhoodSlug, React.ReactNode> = {
  siliconvalley: (<>
    <rect x="8" y="30" width="38" height="46" fill={a2} {...S} /><rect x="54" y="12" width="30" height="64" fill={a1} {...S} />
    <rect x="92" y="38" width="46" height="38" fill={a3} {...S} /><rect x="146" y="22" width="34" height="54" fill={a2} {...S} />
    <path d="M190 76V40h42v36" fill={a1} {...S} /><path d="M69 12V2M69 6h8" stroke="var(--color-ink)" strokeWidth="3" />
    <path d="M16 42h22M16 52h22M62 24h14M62 34h14M62 44h14M200 50h22" stroke="var(--color-ink)" strokeWidth="3" />
  </>),
  heartland: (<>
    <path d="M10 76V44l30-24 30 24v32z" fill={a3} {...S} /><rect x="30" y="54" width="20" height="22" fill={a1} {...S} />
    <path d="M96 76V50l22-18 22 18v26z" fill={a1} {...S} /><rect x="110" y="58" width="16" height="18" fill={a2} {...S} />
    <rect x="156" y="30" width="36" height="46" fill={a2} {...S} /><path d="M150 32 174 10l24 22z" fill={a3} {...S} />
    <path d="M206 76V56M206 56c-12 0-14-14-14-14 14 0 14 14 14 14zM206 62c12 0 14-14 14-14-14 0-14 14-14 14z" fill={a1} {...S} strokeWidth="2.5" />
  </>),
  soho: (<>
    <rect x="6" y="20" width="44" height="56" fill="#fff" {...S} /><rect x="14" y="30" width="12" height="16" fill={a3} {...S} /><rect x="30" y="30" width="12" height="16" fill={a1} {...S} />
    <rect x="58" y="36" width="52" height="40" fill={a1} {...S} /><circle cx="84" cy="54" r="10" fill="#fff" {...S} />
    <rect x="118" y="8" width="36" height="68" fill="var(--color-ink)" {...S} /><path d="M126 20h20M126 34h20M126 48h20" stroke={a1} strokeWidth="4" />
    <rect x="162" y="28" width="68" height="48" fill="#fff" {...S} /><path d="M162 28 196 8l34 20" fill={a3} {...S} /><rect x="184" y="46" width="24" height="30" fill={a2} {...S} />
  </>),
  sunsetstrip: (<>
    <path d="M0 76h240" {...S} /><rect x="10" y="26" width="40" height="50" fill="var(--color-ink)" {...S} />
    <path d="M18 36h24M18 46h24M18 56h14" stroke={a1} strokeWidth="4" /><rect x="60" y="14" width="30" height="62" fill={a3} {...S} />
    <path d="M69 26h12M69 38h12M69 50h12" stroke="#fff" strokeWidth="4" /><path d="M104 76 120 18l16 58z" fill={a1} {...S} />
    <rect x="148" y="34" width="36" height="42" fill={a2} {...S} /><circle cx="166" cy="48" r="6" fill="#fff" {...S} />
    <rect x="194" y="22" width="36" height="54" fill="var(--color-ink)" {...S} /><path d="M202 32h20M202 44h20" stroke={a3} strokeWidth="4" />
  </>),
  enchantedforest: (<>
    <path d="M30 76 30 62M30 62 8 62 30 30 52 62z" fill={a1} {...S} /><path d="M30 76V62" {...S} />
    <path d="M86 76V60M86 60 62 60 86 20 110 60z" fill={a2} {...S} /><path d="M86 76V60" {...S} />
    <path d="M150 76V64M150 64 130 64 150 34 170 64z" fill={a1} {...S} /><path d="M150 76V64" {...S} />
    <path d="M194 76V56M194 56 168 56 194 8 220 56z" fill={a2} {...S} /><path d="M194 76V56" {...S} />
    <circle cx="112" cy="22" r="5" fill={a3} {...S} strokeWidth="2.5" />
  </>),
  motorcity: (<>
    <rect x="8" y="30" width="60" height="46" fill={a2} {...S} /><path d="M8 30 38 12l30 18" fill={a3} {...S} /><rect x="26" y="48" width="24" height="28" fill="var(--color-ink)" {...S} />
    <rect x="78" y="42" width="14" height="34" fill={a1} {...S} /><rect x="100" y="16" width="16" height="60" fill={a1} {...S} /><path d="M100 28h16M100 40h16" stroke="var(--color-ink)" strokeWidth="3" />
    <path d="M128 76V58c0-6 4-8 10-8h30c8 0 14 8 18 14h20c6 0 8 4 8 8v4z" fill={a3} {...S} />
    <circle cx="150" cy="69" r="8" fill="var(--color-ink)" /><circle cx="204" cy="69" r="8" fill="var(--color-ink)" />
  </>),
}

/** Sky details per neighbourhood: they sit behind the skyline, in the top 30 units. Small on purpose. */
const SKY_EXTRAS: Record<NeighbourhoodSlug, React.ReactNode> = {
  siliconvalley: (<g fill="var(--color-ink)"><rect x="100" y="8" width="4" height="4" className="twinkle" /><rect x="112" y="14" width="4" height="4" className="twinkle t2" /><rect x="224" y="10" width="4" height="4" className="twinkle t3" /></g>),
  heartland: (<g transform="translate(0 6)"><path d="M16 12h22a6 6 0 0 0 0-12H28a9 9 0 0 0-16 6 6 6 0 0 0 4 6z" fill="#fff" stroke="var(--color-ink)" strokeWidth="2" /></g>),
  soho: (<path d="M70 8h40M80 16h20" stroke="var(--color-ink)" strokeWidth="3" opacity=".25" />),
  sunsetstrip: (<><circle cx="34" cy="14" r="8" fill="#ffe3ec" stroke="var(--color-ink)" strokeWidth="2.5" /><g fill="#fff"><rect x="100" y="6" width="3" height="3" className="twinkle" /><rect x="150" y="12" width="3" height="3" className="twinkle t2" /><rect x="212" y="6" width="3" height="3" className="twinkle t3" /></g></>),
  enchantedforest: (<g fill={a1} stroke="var(--color-ink)" strokeWidth="1.5"><circle cx="20" cy="26" r="3" className="twinkle" /><circle cx="140" cy="14" r="3" className="twinkle t2" /><circle cx="228" cy="24" r="3" className="twinkle t3" /></g>),
  motorcity: (<g fill="#fff" stroke="var(--color-ink)" strokeWidth="2"><circle cx="48" cy="12" r="5" /><circle cx="58" cy="6" r="4" /></g>),
}

/** Street scene for one neighbourhood. Sits on a baseline; stretch with className (w-full). */
export function Skyline({ hood, ...p }: P & { hood: NeighbourhoodSlug }) {
  return (
    <Svg viewBox="0 0 240 80" {...p}>
      {SKY_EXTRAS[hood]}
      {SKY[hood]}
      <path d="M0 77.5h240" stroke="var(--color-ink)" strokeWidth="3" />
    </Svg>
  )
}

/** A full street: three skylines side by side, used in the footer. Crops from the centre on narrow screens. */
export function StreetStrip(p: P) {
  return (
    <Svg viewBox="0 0 720 80" {...p}>
      <g>{SKY.heartland}</g><g transform="translate(240 0)">{SKY.siliconvalley}</g><g transform="translate(480 0)">{SKY.enchantedforest}</g>
      <path d="M0 77.5h720" stroke="var(--color-ink)" strokeWidth="3" />
    </Svg>
  )
}

/** The Homestead mark: a house with a mailbox flag. Also used as the logo. */
export function HouseMark(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M4 15 16 4l12 11v13H4z" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="3" strokeLinejoin="miter" />
      <rect x="13" y="18" width="7" height="10" fill="var(--color-sun)" stroke="var(--color-ink)" strokeWidth="2.5" />
      <path d="M23 3v7" stroke="var(--color-ink)" strokeWidth="3" />
    </Svg>
  )
}

/** Mailbox mascot with a raised flag and a wink. */
export function Mailbox(p: P) {
  return (
    <Svg viewBox="0 0 64 80" {...p}>
      <path d="M30 56h6v22h-6z" fill="var(--color-ink)" />
      <path d="M6 56V30c0-12 10-20 22-20s22 8 22 20v26z" fill={a2} {...S} />
      <path d="M50 22h10v16H50" fill={a3} {...S} strokeWidth="2.5" /><path d="M54 22V8h8" {...S} strokeWidth="3" fill="none" />
      <rect x="14" y="30" width="22" height="5" fill="var(--color-ink)" />
      <circle cx="20" cy="46" r="3" fill="var(--color-ink)" /><path d="M30 46h8" stroke="var(--color-ink)" strokeWidth="3" />
    </Svg>
  )
}

/** Sun, cloud and rolling hills. Wide; use as a section backdrop at the bottom of a container.
 *  Sun and cloud sit inside the viewBox and the box never crops them (meet, bottom aligned). The hills repeat every 400 units
 *  in both directions, so wider boxes are filled with more hills instead of stretching or slicing the picture. */
export function Landscape(p: P) {
  const tiles = [-3, -2, -1, 0, 1, 2, 3, 4, 5]
  const hill1 = 'M0 80c40-24 90-24 140 0s100 24 150 0 80-12 110 0'
  const hill2 = 'M0 102c50-14 110-10 170 4s150 8 230-4'
  return (
    <Svg viewBox="0 0 400 120" {...p} preserveAspectRatio="xMidYMax meet">
      <circle cx="320" cy="34" r="20" fill={a1} {...S} />
      <path d="M40 42h56a12 12 0 0 0 0-24 18 18 0 0 0-34-2 14 14 0 0 0-22 26z" fill="#fff" {...S} strokeWidth="2.5" />
      {tiles.map((k) => (
        <g key={k} transform={`translate(${k * 400} 0)`}>
          <path d={`M-1 80H0${hill1.slice(5)}h1V120H-1z`} fill="var(--color-moss)" />
          <path d={hill1} fill="none" {...S} />
        </g>
      ))}
      {tiles.map((k) => (
        <g key={`f${k}`} transform={`translate(${k * 400} 0)`}>
          <path d={`M-1 102H0${hill2.slice(6)}h1V120H-1z`} fill={a1} />
          <path d={hill2} fill="none" {...S} />
        </g>
      ))}
    </Svg>
  )
}

/** Row of pixel stars. */
export function PixelStars(p: P) {
  const star = (x: number, y: number, s = 1) => (
    <path key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M4 0h2v4h4v2H6v4H4V6H0V4h4z" fill="currentColor" />
  )
  return (
    <Svg viewBox="0 0 120 40" {...p}>
      {star(4, 6)}{star(40, 22, 1.4)}{star(78, 4, .8)}{star(96, 24)}{star(60, 2, .6)}
    </Svg>
  )
}

/** Wooden sign post with a board that can carry a short label. */
export function SignPost({ label, ...p }: P & { label?: string }) {
  return (
    <Svg viewBox="0 0 120 90" {...p}>
      <path d="M58 30h6v58h-6z" fill="var(--color-ink)" />
      <path d="M8 6h92l12 14-12 14H8z" fill={a1} {...S} />
      {label && <text x="54" y="26" textAnchor="middle" fontFamily="var(--font-display)" fontSize="12" fill="var(--color-ink)">{label}</text>}
      <path d="M36 56h72v18H36l-10-9z" fill={a3} {...S} />
    </Svg>
  )
}

/** Browser window frame with a tiny page sketch inside. */
export function BrowserFrame({ url = 'homestead.app/you', ...p }: P & { url?: string }) {
  return (
    <Svg viewBox="0 0 200 130" {...p} preserveAspectRatio="xMidYMid meet">
      <rect x="3" y="3" width="194" height="124" fill="#fff" {...S} /><path d="M3 24h194" {...S} /><rect x="3" y="3" width="194" height="21" fill={a1} {...S} />
      <circle cx="14" cy="13.5" r="3" fill={a3} /><circle cx="25" cy="13.5" r="3" fill={a2} />
      <rect x="40" y="8" width="140" height="11" fill="#fff" stroke="var(--color-ink)" strokeWidth="2" />
      <text x="46" y="17" fontFamily="var(--font-display)" fontSize="7" fill="var(--color-ink)">{url}</text>
      <rect x="14" y="36" width="80" height="14" fill={a3} {...S} strokeWidth="2.5" /><rect x="14" y="58" width="100" height="6" fill="var(--color-ink)" /><rect x="14" y="70" width="70" height="6" fill="var(--color-ink)" opacity=".4" />
      <rect x="124" y="36" width="60" height="50" fill={a2} {...S} strokeWidth="2.5" /><rect x="14" y="90" width="170" height="28" fill={a1} {...S} strokeWidth="2.5" />
    </Svg>
  )
}

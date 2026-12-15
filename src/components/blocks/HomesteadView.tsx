import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Hammer } from 'lucide-react'
import { blockWrap } from '../../lib/blockStyle'
import { pageStyle } from '../../lib/theme'
import { langDir, pageLang } from '../../lib/language'
import type { Homestead, Neighbourhood } from '../../types'
import BlockRenderer from './BlockRenderer'
import { CursorTrail, DialUp, PageMeta } from './PageExtras'
import StreetSign from './StreetSign'
import { Skyline } from '../art'

/** The themed page: street sign, blocks, footer. Used by the public route and the builder preview. */
export default function HomesteadView({ homestead, hood, views, live = false, extras, selectedId, tools }: { homestead: Homestead; hood: Neighbourhood; views: number | null; /** Extra sections rendered after the blocks (community features on the public page). */ extras?: ReactNode; /** True on the public page: turns on the opt-in cursor trail and dial-up screen. */ live?: boolean; /** Builder preview only: outlines this block. */ selectedId?: string | null; /** Builder preview only: a small toolbar shown on hover, focus and for the selected block. */ tools?: (b: Homestead['blocks'][number], index: number) => ReactNode }) {
  const firstHeaderId = homestead.blocks.find((b) => b.type === 'header')?.id
  const ctx = { homestead, hood, views, firstHeaderId }
  const lang = pageLang(homestead.theme)
  return (
    <div className="hs-page @container px-4 py-8 sm:py-12" style={pageStyle(hood, homestead.theme)} lang={lang} dir={langDir(lang)}>
      {live && homestead.theme.dialup && <DialUp homesteadId={homestead.id} />}
      {live && homestead.theme.cursorTrail && <CursorTrail />}
      <div className="mx-auto grid max-w-2xl gap-5">
        <StreetSign hood={hood} name={homestead.name} />
        {!firstHeaderId && <h1 className="sr-only">{homestead.title}</h1>}
        {homestead.blocks.map((b, i) => {
          const w = blockWrap(b)
          return (
            <div key={b.id} data-selected={selectedId === b.id ? 'true' : undefined} className={`anim-pop ${tools ? 'blk' : ''} ${w.className}`} style={{ animationDelay: `${Math.min(i, 8) * 40}ms`, ...w.style }}>
              <BlockRenderer block={b} ctx={ctx} />
              {tools?.(b, i)}
            </div>
          )
        })}
        {homestead.blocks.length === 0 && (
          <div className="hs-card bg-white p-6 text-center">This page has no blocks yet.</div>
        )}
        {extras}
        <PageMeta homestead={homestead} views={views} />
        <footer className="hs-foot print:hidden" lang="en" dir="ltr">
          <span className="t-label">Made on Homestead</span>
          <Link to="/new" className="hs-pill"><Hammer aria-hidden size={16} /> Claim your own address</Link>
        </footer>
        <Skyline hood={hood.slug} className={`hood-${hood.slug} hs-skyline block h-16 w-full sm:h-20 print:hidden`} />
      </div>
    </div>
  )
}

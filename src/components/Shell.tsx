import { Activity, Contrast } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { HouseMark, StreetStrip } from './art'
import { NEIGHBOURHOODS } from '../data/neighbourhoods'
import { contrastHigh, motionReduced, setPref } from '../lib/prefs'

/** Two header toggles. Pressed means the setting is on. Their starting value comes from the OS prefers-* setting. */
function DisplayToggles() {
  const [reduce, setReduce] = useState(motionReduced)
  const [high, setHigh] = useState(contrastHigh)
  return (
    <div className="flex items-center gap-0 min-[400px]:gap-0.5 sm:gap-1" role="group" aria-label="Display settings">
      <button type="button" className="icon-btn" aria-pressed={reduce} aria-label="Reduce motion" title="Reduce motion"
        onClick={() => { setPref('motion', !reduce); setReduce(!reduce) }}><Activity aria-hidden size={20} strokeWidth={2.5} /></button>
      <button type="button" className="icon-btn" aria-pressed={high} aria-label="High contrast" title="High contrast"
        onClick={() => { setPref('contrast', !high); setHigh(!high) }}><Contrast aria-hidden size={20} strokeWidth={2.5} /></button>
    </div>
  )
}

export default function Shell() {
  const { pathname } = useLocation()
  const bare = pathname.startsWith('/build/')
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className={`${bare ? '' : 'sticky top-0 z-30 '}border-b-4 border-ink bg-sun print:hidden`}>
        <nav className={`mx-auto flex max-w-6xl items-center justify-between gap-1 px-2 min-[400px]:px-3 sm:gap-2 sm:px-4 ${bare ? 'py-0' : 'py-1.5'}`} aria-label="Main">
          <Link to="/" className="group inline-flex min-h-11 min-w-11 items-center gap-2 rounded-chunk pr-1 font-display text-xl uppercase">
            <HouseMark className="size-9 shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-active:scale-95" />
            <span className="sr-only min-[480px]:not-sr-only group-hover:underline">Homestead</span>
          </Link>
          <div className="flex items-center gap-0 min-[400px]:gap-0.5 sm:gap-1">
            <NavLink to="/explore" className="nav-link">Explore</NavLink>
            <Link to="/new" className="btn btn-brick !px-2 min-[400px]:!px-3 sm:!px-4">Claim<span className="hidden sm:inline"> yours</span></Link>
            <DisplayToggles />
          </div>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="anim-page flex-1 outline-none" key={pathname}><Outlet /></main>
      {!bare && (
        <footer className="border-t-4 border-ink bg-ink text-paper print:hidden">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-4 pt-8 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 font-display text-xl uppercase"><HouseMark className="size-8" aria-hidden /> Homestead</p>
              <p className="mt-2 max-w-sm text-sm">GeoCities (1994-2009), resurrected. This time, your page is yours.</p>
            </div>
            <div>
              <p className="t-label text-sun">Neighbourhoods</p>
              <ul className="mt-1 grid grid-cols-2 gap-x-3 text-sm sm:grid-cols-1">
                {NEIGHBOURHOODS.map((n) => (
                  <li key={n.slug}><Link to={`/explore?hood=${n.slug}`} className="foot-link">{n.name}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <p className="t-label text-sun">Around town</p>
              <ul className="mt-1 text-sm">
                <li><Link to="/explore" className="foot-link">Explore</Link></li>
                <li><Link to="/new" className="foot-link">Claim your address</Link></li>
                <li><Link to="/errors" className="foot-link">Error log</Link></li>
                <li><Link to="/built-with-kiro" className="foot-link">Built with Kiro</Link></li>
              </ul>
            </div>
          </div>
          <p className="mx-auto max-w-6xl px-4 pb-6 text-sm text-paper/80">Privacy: no tracking, no cookies, no ads. Your pages and edit key stay in this browser unless the site is connected to a database.</p>
          <StreetStrip className="block aspect-[9/1] min-h-14 w-full border-t-4 border-paper bg-sky-tint" style={{ ['--art-1' as string]: '#ffd23f', ['--art-2' as string]: '#3ec1d3', ['--art-3' as string]: '#ff5a36' }} />
        </footer>
      )}
    </div>
  )
}

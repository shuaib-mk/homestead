import { Activity, Contrast, Home } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { contrastHigh, motionReduced, setPref } from '../lib/prefs'

const link = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-3 font-display text-sm uppercase rounded-chunk border-2 border-transparent hover:border-ink hover:bg-sun focus-visible:bg-sun transition-colors ${isActive ? 'bg-sun border-ink' : ''}`

const tog = 'inline-flex size-11 items-center justify-center rounded-chunk border-2 border-ink bg-paper hover:bg-white aria-pressed:bg-ink aria-pressed:text-paper'

/** Two header toggles. Pressed means the setting is on. Their starting value comes from the OS prefers-* setting. */
function DisplayToggles() {
  const [reduce, setReduce] = useState(motionReduced)
  const [high, setHigh] = useState(contrastHigh)
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Display settings">
      <button type="button" className={tog} aria-pressed={reduce} aria-label="Reduce motion" title="Reduce motion"
        onClick={() => { setPref('motion', !reduce); setReduce(!reduce) }}><Activity aria-hidden size={20} strokeWidth={2.5} /></button>
      <button type="button" className={tog} aria-pressed={high} aria-label="High contrast" title="High contrast"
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
      <header className="border-b-4 border-ink bg-sun print:hidden">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2" aria-label="Main">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-display text-xl uppercase hover:underline">
            <Home aria-hidden size={24} strokeWidth={3} /> Homestead
          </Link>
          <div className="flex items-center gap-1">
            <NavLink to="/explore" className={link}>Explore</NavLink>
            <Link to="/new" className="btn btn-brick">Claim yours</Link>
            <DisplayToggles />
          </div>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Outlet /></main>
      {!bare && (
        <footer className="border-t-4 border-ink bg-ink px-4 py-6 text-center text-sm text-paper print:hidden">
          <p className="font-display uppercase">Homestead</p>
          <p>GeoCities (1994-2009), resurrected. This time, your page is yours.</p>
          <p className="mx-auto mt-2 max-w-xl">Privacy: no tracking, no cookies, no ads. Your pages and edit key stay in this browser unless the site is connected to a database. <Link to="/errors" className="inline-flex min-h-11 items-center px-2 underline">Error log</Link> <Link to="/built-with-kiro" className="inline-flex min-h-11 items-center px-2 underline">Built with Kiro</Link></p>
        </footer>
      )}
    </div>
  )
}

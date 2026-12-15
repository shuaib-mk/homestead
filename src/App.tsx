import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Shell from './components/Shell'
import Landing from './pages/Landing'
import PublicPage from './pages/PublicPage'
import NotFound from './pages/NotFound'
import ErrorLog from './pages/ErrorLog'

// Route-level chunks keep the entry bundle (landing, public page, shell) small.
const Explore = lazy(() => import('./pages/Explore'))
const Claim = lazy(() => import('./pages/Claim'))
const Builder = lazy(() => import('./pages/Builder'))
const TextView = lazy(() => import('./pages/TextView'))
const BoxView = lazy(() => import('./pages/BoxView'))
const BuiltWithKiro = lazy(() => import('./pages/BuiltWithKiro'))
const loading = <div className="mx-auto max-w-2xl px-4 py-10" role="status" aria-label="Loading page"><div className="skeleton h-40" /></div>

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Landing />} />
        <Route path="/explore" element={<Suspense fallback={loading}><Explore /></Suspense>} />
        <Route path="/new" element={<Suspense fallback={loading}><Claim /></Suspense>} />
        <Route path="/built-with-kiro" element={<Suspense fallback={loading}><BuiltWithKiro /></Suspense>} />
        <Route path="/errors" element={<ErrorLog />} />
        <Route path="/build/:neighbourhood/:name" element={<Suspense fallback={loading}><Builder /></Suspense>} />
        <Route path="/:neighbourhood/:name" element={<PublicPage />} />
        <Route path="/:neighbourhood/:name/text" element={<Suspense fallback={loading}><TextView /></Suspense>} />
        <Route path="/:neighbourhood/:name/box" element={<Suspense fallback={loading}><BoxView /></Suspense>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

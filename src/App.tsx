import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Shell from './components/Shell'
import Landing from './pages/Landing'
import Explore from './pages/Explore'
import Claim from './pages/Claim'
import Builder from './pages/Builder'
import PublicPage from './pages/PublicPage'
import NotFound from './pages/NotFound'
import ErrorLog from './pages/ErrorLog'

// Read-only views that few visitors open: separate chunks, outside the entry bundle.
const TextView = lazy(() => import('./pages/TextView'))
const BoxView = lazy(() => import('./pages/BoxView'))
const BuiltWithKiro = lazy(() => import('./pages/BuiltWithKiro'))
const loading = <div className="mx-auto max-w-2xl px-4 py-10" role="status" aria-label="Loading page"><div className="skeleton h-40" /></div>

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Landing />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/new" element={<Claim />} />
        <Route path="/built-with-kiro" element={<Suspense fallback={loading}><BuiltWithKiro /></Suspense>} />
        <Route path="/errors" element={<ErrorLog />} />
        <Route path="/build/:neighbourhood/:name" element={<Builder />} />
        <Route path="/:neighbourhood/:name" element={<PublicPage />} />
        <Route path="/:neighbourhood/:name/text" element={<Suspense fallback={loading}><TextView /></Suspense>} />
        <Route path="/:neighbourhood/:name/box" element={<Suspense fallback={loading}><BoxView /></Suspense>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

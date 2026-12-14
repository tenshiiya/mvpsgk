import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Sidebar, Topbar } from './components'
import Portfolio from './pages/Portfolio'
import ProjectDashboard from './pages/ProjectDashboard'
import ProjectMap from './pages/ProjectMap'
import ProjectCompare from './pages/ProjectCompare'
import Findings from './pages/Findings'
import FindingDetail from './pages/FindingDetail'
import Reports from './pages/Reports'
import MediaLibrary from './pages/MediaLibrary'
import Analysis from './pages/Analysis'

const Cadastre = lazy(() => import('./pages/Cadastre'))

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-main">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="content">
          <Suspense fallback={<div className="page"><div className="card"><div className="empty-inline">Загружаем раздел…</div></div></div>}>
          <Routes>
            <Route path="/" element={<Portfolio />} />
            <Route path="/project/:id" element={<ProjectDashboard />} />
            <Route path="/project/:id/map" element={<ProjectMap />} />
            <Route path="/project/:id/compare" element={<ProjectCompare />} />
            <Route path="/project/:id/findings" element={<Findings />} />
            <Route path="/project/:projectId/findings/:findingId" element={<FindingDetail />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/media" element={<MediaLibrary />} />
            <Route path="/cadastre" element={<Cadastre />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  )
}

export default App

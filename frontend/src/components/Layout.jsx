import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Camera,
  Clock3,
  Factory,
  FileText,
  Menu,
  ScanSearch,
  X,
} from 'lucide-react'
import { useState } from 'react'

const navigation = [
  { label: 'Factory Dashboard', path: '/', icon: BarChart3 },
  { label: 'AI Quality Inspection', path: '/inspection', icon: ScanSearch },
  { label: 'Live Camera', path: '/live', icon: Camera },
  { label: 'Inspection History', path: '/history', icon: Clock3 },
  { label: 'Reports', path: '/reports', icon: FileText },
]

function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { pathname } = useLocation()

  const pageTitle = navigation.find((item) => item.path === pathname)?.label || 'Factory Dashboard'

  return (
    <div className="min-h-screen bg-violet-950 text-violet-100 lg:flex">
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-violet-500/20 bg-violet-950 px-5 py-6 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300">
              <Factory size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-violet-50">VisionLine</p>
              <p className="text-xs text-violet-400">Factory Intelligence</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-violet-300 hover:bg-violet-800 lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-8 px-3 text-xs font-semibold uppercase tracking-[0.18em] text-violet-400">Workspace</p>
        <nav className="mt-3 flex-1 space-y-1" aria-label="Primary navigation">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-violet-400/10 text-violet-300'
                    : 'text-violet-300 hover:bg-violet-900 hover:text-violet-50'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 rounded-2xl border border-violet-500/20 bg-violet-900/70 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-violet-50">
            <Activity size={16} className="text-emerald-400" />
            Model status
          </div>
          <p className="mt-2 text-xs leading-5 text-violet-400">
            Waiting for trained MVTec AD weights. Demo metrics are labeled as simulated.
          </p>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-violet-950/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-violet-500/20 bg-violet-950/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-violet-500/20 p-2 text-violet-200 hover:bg-violet-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-violet-300">Operations overview</p>
              <h1 className="text-sm font-semibold text-violet-50 sm:text-base">{pageTitle}</h1>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Demo mode · Sample data
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default Layout

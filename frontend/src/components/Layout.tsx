import { NavLink, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  Bot,
  History,
  Wrench,
  Settings as SettingsIcon,
  Zap,
} from 'lucide-react'
import { ToastProvider } from './Toast'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/workspace', label: 'Agent Workspace', icon: Bot },
  { to: '/history', label: 'Task History', icon: History },
  { to: '/tools', label: 'Tool Management', icon: Wrench },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-[#0b0714]">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-white/5 bg-[#120c22]">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-500/25">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">AgentFlow</div>
            <div className="text-[11px] text-violet-300/60">AI Automation Agent</div>
          </div>
        </div>
        <nav className="mt-2 flex-1 space-y-1 px-3">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-violet-500/15 text-violet-200'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-4.5 w-4.5 ${isActive ? 'text-violet-300' : 'text-zinc-500 group-hover:text-zinc-300'}`} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/5 px-5 py-4 text-[11px] text-zinc-600">
          v1.0 · FastAPI + LangGraph-style orchestration
        </div>
      </aside>

      {/* Main */}
      <main className="ml-60 flex-1">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mx-auto max-w-6xl px-8 py-8"
        >
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </motion.div>
      </main>
    </div>
  )
}

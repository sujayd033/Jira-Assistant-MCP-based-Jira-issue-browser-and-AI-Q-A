import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bot,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  ArrowRight,
  Activity,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import { api } from '../lib/api'
import type { DashboardStats } from '../types'

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = () =>
      api
        .stats()
        .then((s) => {
          setStats(s)
          setError(null)
        })
        .catch((e) => setError(e.message))
    load()
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-400">Overview of your automation agent activity</p>
        </div>
        <Link
          to="/workspace"
          className="flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:bg-violet-400"
        >
          <Bot className="h-4 w-4" /> New Task
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          Backend unreachable: {error}. Start the API with <code>uvicorn app.main:app</code> in <code>backend/</code>.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Tasks" value={stats?.total_tasks ?? '—'} icon={<Bot className="h-5 w-5" />} accent="violet" />
        <StatCard label="Completed" value={stats?.completed ?? '—'} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Failed" value={stats?.failed ?? '—'} icon={<XCircle className="h-5 w-5" />} accent="rose" />
        <StatCard label="Running" value={stats?.running ?? '—'} icon={<Loader2 className="h-5 w-5" />} accent="sky" hint={`${stats?.pending ?? 0} pending`} />
      </div>

      <div className="rounded-2xl border border-white/5 bg-white/[0.03]">
        <div className="flex items-center gap-2 border-b border-white/5 px-5 py-4">
          <Activity className="h-4 w-4 text-violet-300" />
          <h2 className="text-sm font-semibold text-white">Recent Activity</h2>
        </div>
        {!stats?.recent_activity?.length ? (
          <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
            <Clock className="h-8 w-8 text-zinc-600" />
            <p className="text-sm text-zinc-500">No tasks yet. Give the agent an instruction to get started.</p>
            <Link to="/workspace" className="mt-1 text-sm text-violet-300 hover:text-violet-200">
              Open Agent Workspace →
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {stats.recent_activity.map((t, i) => (
              <motion.li
                key={t.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.03 }}
              >
                <Link
                  to={`/history/${t.id}`}
                  className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-white/[0.03]"
                >
                  <span className="w-10 font-mono text-xs text-zinc-500">#{t.id}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">{t.instruction}</span>
                  <StatusBadge status={t.status as never} />
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-600" />
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

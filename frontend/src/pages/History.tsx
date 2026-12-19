import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { History as HistoryIcon, Search } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import { api } from '../lib/api'
import type { TaskSummary } from '../types'

const FILTERS = ['all', 'completed', 'failed', 'running', 'pending'] as const

export default function History() {
  const [tasks, setTasks] = useState<TaskSummary[]>([])
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .listTasks(filter === 'all' ? undefined : filter)
      .then(setTasks)
      .catch((e) => setError(e.message))
  }, [filter])

  const visible = tasks.filter((t) =>
    t.instruction.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Task History</h1>
        <p className="mt-1 text-sm text-zinc-400">Every instruction the agent has executed</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-white/10 bg-black/30 p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f ? 'bg-violet-500/30 text-violet-200' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search instructions…"
            className="w-64 rounded-xl border border-white/10 bg-black/30 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-violet-500/50"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03]">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <HistoryIcon className="h-8 w-8 text-zinc-600" />
            <p className="text-sm text-zinc-500">No tasks found.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3 font-medium">ID</th>
                <th className="px-5 py-3 font-medium">Instruction</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Steps</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map((t) => (
                <tr key={t.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-mono text-xs text-zinc-500">#{t.id}</td>
                  <td className="max-w-md px-5 py-3">
                    <Link to={`/history/${t.id}`} className="line-clamp-1 text-zinc-200 hover:text-violet-300">
                      {t.instruction}
                    </Link>
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-5 py-3 font-mono text-xs text-zinc-400">
                    {t.completed_steps}/{t.step_count}
                    {t.failed_steps > 0 && <span className="text-rose-400"> ({t.failed_steps} failed)</span>}
                  </td>
                  <td className="px-5 py-3 text-xs text-zinc-400">
                    {t.duration_seconds != null ? `${t.duration_seconds.toFixed(1)}s` : '—'}
                  </td>
                  <td className="px-5 py-3 text-xs text-zinc-500">
                    {new Date(t.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

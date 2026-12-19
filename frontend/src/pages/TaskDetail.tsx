import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Play, Pause, XCircle, FileText, ScrollText, Download } from 'lucide-react'
import StepCard from '../components/StepCard'
import StatusBadge from '../components/StatusBadge'
import { api } from '../lib/api'
import { useToast } from '../components/Toast'
import type { LogEntry, Task } from '../types'

export default function TaskDetail() {
  const { id } = useParams()
  const taskId = Number(id)
  const [task, setTask] = useState<Task | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const load = useCallback(async () => {
    try {
      const [t, l] = await Promise.all([api.getTask(taskId), api.taskLogs(taskId)])
      setTask(t)
      setLogs(l)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load task')
    }
  }, [taskId])

  useEffect(() => {
    load()
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [load])

  const act = async (fn: () => Promise<Task>, ok: string) => {
    try {
      setTask(await fn())
      toast.success(ok)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed')
    }
  }

  if (error) return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{error}</div>
  if (!task) return <div className="text-sm text-zinc-500">Loading…</div>

  const isActive = ['pending', 'running', 'paused', 'awaiting_approval', 'planning'].includes(task.status)

  return (
    <div className="space-y-6">
      <Link to="/history" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200">
        <ArrowLeft className="h-4 w-4" /> Back to history
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-lg text-white">Task #{task.id}</h1>
            <StatusBadge status={task.status} />
          </div>
          <p className="mt-2 max-w-2xl text-sm text-zinc-300">{task.instruction}</p>
          <div className="mt-2 flex gap-4 text-xs text-zinc-500">
            <span>Created: {new Date(task.created_at).toLocaleString()}</span>
            {task.duration_seconds != null && <span>Duration: {task.duration_seconds.toFixed(1)}s</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {!isActive && task.status !== 'completed' && (
            <button onClick={() => act(() => api.executeTask(task.id), 'Execution started')}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30">
              <Play className="h-3.5 w-3.5" /> Execute
            </button>
          )}
          {task.status === 'running' && (
            <button onClick={() => act(() => api.pauseTask(task.id), 'Paused')}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/30">
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
          )}
          {task.status === 'paused' && (
            <button onClick={() => act(() => api.resumeTask(task.id), 'Resumed')}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/30">
              <Play className="h-3.5 w-3.5" /> Resume
            </button>
          )}
          {isActive && (
            <button onClick={() => act(() => api.cancelTask(task.id), 'Cancelled')}
              className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/30">
              <XCircle className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>
      </div>

      {task.plan?.summary && (
        <div className="rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-sm text-zinc-300">
          <span className="font-semibold text-violet-300">Plan: </span>{task.plan.summary}
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-white">Steps</h2>
        {task.steps.map((s) => (
          <StepCard
            key={s.step_id}
            step={s}
            onApprove={(sid) => act(() => api.approveStep(task.id, sid, true), 'Approved')}
            onReject={(sid) => act(() => api.approveStep(task.id, sid, false), 'Rejected')}
          />
        ))}
      </div>

      {task.result?.artifacts && task.result.artifacts.length > 0 && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <FileText className="h-4 w-4" /> Output artifacts
          </div>
          <ul className="mt-2 space-y-1">
            {task.result.artifacts.map((a) => (
              <li key={a} className="flex items-center gap-2 font-mono text-xs text-zinc-300">
                <Download className="h-3.5 w-3.5 text-zinc-500" />
                backend/workspace/{a}
              </li>
            ))}
          </ul>
        </div>
      )}

      {task.error && (
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
          <div className="text-sm font-semibold text-rose-300">Task error</div>
          <pre className="mt-1 font-mono text-xs text-rose-200">{task.error}</pre>
        </div>
      )}

      <div className="rounded-2xl border border-white/5 bg-black/30">
        <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
          <ScrollText className="h-4 w-4 text-zinc-400" />
          <h2 className="text-sm font-semibold text-white">Audit Log</h2>
        </div>
        <div className="max-h-80 overflow-y-auto px-4 py-3 font-mono text-xs">
          {logs.length === 0 && <div className="text-zinc-600">No log entries.</div>}
          {logs.map((l) => (
            <div key={l.id} className="flex gap-3 py-0.5">
              <span className="shrink-0 text-zinc-600">{new Date(l.created_at).toLocaleTimeString()}</span>
              <span className="text-zinc-400">{l.event}</span>
              {l.step_id && <span className="text-violet-300">[{l.step_id}]</span>}
              {l.detail && <span className="truncate text-zinc-600">{JSON.stringify(l.detail).slice(0, 120)}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

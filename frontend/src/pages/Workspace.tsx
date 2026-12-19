import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Send,
  Play,
  Pause,
  XCircle,
  Loader2,
  ScrollText,
  ListChecks,
  Terminal,
} from 'lucide-react'
import StepCard from '../components/StepCard'
import StatusBadge from '../components/StatusBadge'
import { api, subscribeEvents } from '../lib/api'
import { useToast } from '../components/Toast'
import { cn } from '../lib/utils'
import type { AgentEvent, Task } from '../types'

interface LogLine {
  id: number
  time: string
  text: string
  kind: 'info' | 'ok' | 'err' | 'warn'
}

const ACTIVE = new Set(['pending', 'running', 'paused', 'awaiting_approval', 'planning'])

export default function Workspace() {
  const [instruction, setInstruction] = useState('')
  const [task, setTask] = useState<Task | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [logs, setLogs] = useState<LogLine[]>([])
  const [approvals, setApprovals] = useState<Record<string, Record<string, unknown>>>({})
  const logId = useRef(0)
  const logRef = useRef<HTMLDivElement>(null)
  const toast = useToast()

  const addLog = useCallback((text: string, kind: LogLine['kind'] = 'info') => {
    setLogs((l) => [
      ...l.slice(-199),
      { id: ++logId.current, time: new Date().toLocaleTimeString(), text, kind },
    ])
  }, [])

  const refresh = useCallback(async (id: number) => {
    try {
      setTask(await api.getTask(id))
    } catch {
      /* transient */
    }
  }, [])

  // SSE subscription for live updates
  useEffect(() => {
    const unsub = subscribeEvents((e: { event: string; data: Record<string, unknown> }) => {
      const ev = e as unknown as AgentEvent
      const d = ev.data ?? {}
      const tid = d.task_id as number | undefined
      if (tid == null) return
      if (task && tid !== task.id) return

      switch (ev.event) {
        case 'task_started':
          addLog(`Task #${tid} started`)
          break
        case 'step_started':
          addLog(`Step ${d.step_id} started (${d.tool})`)
          break
        case 'step_completed':
          addLog(`Step ${d.step_id} completed`, 'ok')
          break
        case 'step_failed':
          addLog(`Step ${d.step_id} failed: ${d.error}`, 'err')
          break
        case 'step_retry':
          addLog(`Step ${d.step_id} retry ${d.attempt}: ${d.error}`, 'warn')
          break
        case 'step_skipped':
          addLog(`Step ${d.step_id} skipped: ${d.reason ?? 'dependency failed'}`, 'warn')
          break
        case 'approval_required':
          addLog(`Approval required for step ${d.step_id}`, 'warn')
          if (d.step_id && d.tool_input) {
            setApprovals((a) => ({ ...a, [d.step_id as string]: d.tool_input as Record<string, unknown> }))
          }
          break
        case 'task_completed':
          addLog(`Task #${tid} completed`, 'ok')
          toast.success(`Task #${tid} completed`)
          break
        case 'task_failed':
          addLog(`Task #${tid} failed: ${d.error ?? 'step failure'}`, 'err')
          toast.error(`Task #${tid} failed`)
          break
        case 'task_cancelled':
          addLog(`Task #${tid} cancelled`, 'warn')
          break
        case 'task_paused':
          addLog(`Task #${tid} paused`)
          break
        case 'task_resumed':
          addLog(`Task #${tid} resumed`)
          break
      }
      refresh(tid)
    })
    return unsub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id])

  // Poll while active (covers missed SSE events)
  useEffect(() => {
    if (!task || !ACTIVE.has(task.status)) return
    const t = setInterval(() => refresh(task.id), 3000)
    return () => clearInterval(t)
  }, [task, refresh])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [logs])

  const submit = async () => {
    const text = instruction.trim()
    if (text.length < 3) {
      toast.warning('Enter an instruction first')
      return
    }
    setSubmitting(true)
    setLogs([])
    try {
      const t = await api.createTask(text, true)
      setTask(t)
      setApprovals({})
      addLog(`Task #${t.id} created — plan generated with ${t.steps.length} step(s)`)
      if (t.plan && typeof t.plan === 'object' && 'clarification_needed' in t.plan && t.plan.clarification_needed) {
        addLog(`Planner note: ${t.plan.clarification_needed}`, 'warn')
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to create task')
    } finally {
      setSubmitting(false)
    }
  }

  const act = async (fn: () => Promise<Task>, ok: string) => {
    if (!task) return
    try {
      setTask(await fn())
      addLog(ok)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed')
    }
  }

  const approve = (stepId: string, approved: boolean) =>
    task && act(() => api.approveStep(task.id, stepId, approved), `Step ${stepId} ${approved ? 'approved' : 'rejected'}`)

  const isActive = task ? ACTIVE.has(task.status) : false

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Agent Workspace</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Describe a goal in plain language — the agent plans, executes and reports back.
        </p>
      </div>

      {/* Instruction input */}
      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
          }}
          placeholder="e.g. Research the top 5 AI companies in Bengaluru, collect their names, websites, descriptions, and save the results in a CSV file."
          rows={4}
          className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20"
        />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-zinc-500">Ctrl+Enter to execute</span>
          <button
            onClick={submit}
            disabled={submitting}
            className="flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:bg-violet-400 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Execute
          </button>
        </div>
      </div>

      {task && (
        <>
          {/* Task header + controls */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-5 py-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-zinc-500">#{task.id}</span>
                <StatusBadge status={task.status} />
                {task.duration_seconds != null && (
                  <span className="text-xs text-zinc-500">{task.duration_seconds.toFixed(1)}s</span>
                )}
              </div>
              <p className="mt-1 truncate text-sm text-zinc-300">{task.instruction}</p>
            </div>
            <div className="flex gap-2">
              {!isActive && task.status !== 'completed' && (
                <button
                  onClick={() => act(() => api.executeTask(task.id), 'Execution started')}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Play className="h-3.5 w-3.5" /> Execute
                </button>
              )}
              {task.status === 'running' && (
                <button
                  onClick={() => act(() => api.pauseTask(task.id), 'Task paused')}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
              )}
              {task.status === 'paused' && (
                <button
                  onClick={() => act(() => api.resumeTask(task.id), 'Task resumed')}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/30"
                >
                  <Play className="h-3.5 w-3.5" /> Resume
                </button>
              )}
              {isActive && (
                <button
                  onClick={() => act(() => api.cancelTask(task.id), 'Cancel requested')}
                  className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
            </div>
          </motion.div>

          {/* Plan summary */}
          {task.plan && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-violet-300" />
                <h2 className="text-sm font-semibold text-white">Execution Plan</h2>
                {task.plan.summary && (
                  <span className="text-xs text-zinc-500">— {task.plan.summary}</span>
                )}
              </div>
              {task.plan.clarification_needed && (
                <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  {task.plan.clarification_needed}
                </div>
              )}
            </div>
          )}

          {/* Steps */}
          <div className="space-y-2">
            {task.steps.map((s) => (
              <StepCard
                key={s.step_id}
                step={s}
                liveInput={approvals[s.step_id]}
                onApprove={(id) => approve(id, true)}
                onReject={(id) => approve(id, false)}
              />
            ))}
          </div>

          {/* Result */}
          {task.result && (
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <h3 className="text-sm font-semibold text-emerald-300">Result</h3>
              <p className="mt-1 text-sm text-zinc-300">{task.result.summary}</p>
              {task.result.artifacts && task.result.artifacts.length > 0 && (
                <div className="mt-2 font-mono text-xs text-violet-300">
                  Files: {task.result.artifacts.join(', ')} (in backend/workspace/)
                </div>
              )}
            </div>
          )}
          {task.error && (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
              <h3 className="text-sm font-semibold text-rose-300">Error</h3>
              <p className="mt-1 font-mono text-xs text-rose-200">{task.error}</p>
            </div>
          )}

          {/* Activity log */}
          <div className="rounded-2xl border border-white/5 bg-black/30">
            <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
              <Terminal className="h-4 w-4 text-zinc-400" />
              <h3 className="text-sm font-semibold text-white">Agent Activity</h3>
              <ScrollText className="ml-auto h-4 w-4 text-zinc-600" />
            </div>
            <div ref={logRef} className="h-56 overflow-y-auto px-4 py-3 font-mono text-xs">
              {logs.length === 0 && <div className="text-zinc-600">Waiting for agent events…</div>}
              {logs.map((l) => (
                <div key={l.id} className="flex gap-3 py-0.5">
                  <span className="shrink-0 text-zinc-600">{l.time}</span>
                  <span
                    className={cn(
                      l.kind === 'ok' && 'text-emerald-300',
                      l.kind === 'err' && 'text-rose-300',
                      l.kind === 'warn' && 'text-amber-300',
                      l.kind === 'info' && 'text-zinc-300',
                    )}
                  >
                    {l.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

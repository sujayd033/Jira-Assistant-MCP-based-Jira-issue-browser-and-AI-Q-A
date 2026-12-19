import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  SkipForward,
  ChevronDown,
  Wrench,
  ShieldAlert,
  Check,
  X,
} from 'lucide-react'
import StatusBadge from './StatusBadge'
import { cn } from '../lib/utils'
import type { TaskStep } from '../types'

const icons: Record<string, React.ReactNode> = {
  pending: <Clock className="h-4 w-4 text-zinc-500" />,
  running: <Loader2 className="h-4 w-4 animate-spin text-sky-400" />,
  completed: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
  failed: <XCircle className="h-4 w-4 text-rose-400" />,
  skipped: <SkipForward className="h-4 w-4 text-zinc-500" />,
  awaiting_approval: <ShieldAlert className="h-4 w-4 text-amber-400" />,
}

export default function StepCard({
  step,
  onApprove,
  onReject,
  liveInput,
}: {
  step: TaskStep
  onApprove?: (stepId: string) => void
  onReject?: (stepId: string) => void
  liveInput?: Record<string, unknown>
}) {
  const [open, setOpen] = useState(false)
  const input = liveInput ?? step.tool_input

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border bg-white/[0.02] transition-colors',
        step.status === 'running' ? 'border-sky-500/30' :
        step.status === 'awaiting_approval' ? 'border-amber-500/40' :
        step.status === 'failed' ? 'border-rose-500/30' :
        'border-white/5',
      )}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5">
          {icons[step.status]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-zinc-100">{step.description}</span>
            {step.sensitive && <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
            <Wrench className="h-3 w-3" />
            <code className="font-mono">{step.tool_name}</code>
            {step.depends_on.length > 0 && (
              <span>· after {step.depends_on.join(', ')}</span>
            )}
            {step.retry_count > 0 && <span className="text-amber-400">· {step.retry_count} retries</span>}
          </div>
        </div>
        <StatusBadge status={step.status} />
        <ChevronDown className={cn('h-4 w-4 text-zinc-500 transition-transform', open && 'rotate-180')} />
      </button>

      {step.status === 'awaiting_approval' && onApprove && onReject && (
        <div className="border-t border-amber-500/20 bg-amber-500/5 px-4 py-3">
          <p className="mb-2 text-xs text-amber-200/80">
            This step performs a sensitive action. Review the input and approve to continue.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onApprove(step.step_id)}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
            >
              <Check className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              onClick={() => onReject(step.step_id)}
              className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="space-y-3 border-t border-white/5 px-4 py-3">
          <div>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Input</div>
            <pre className="max-h-48 overflow-auto rounded-lg bg-black/30 p-3 font-mono text-xs text-zinc-300">
              {JSON.stringify(input, null, 2)}
            </pre>
          </div>
          {step.output && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Output</div>
              <pre className="max-h-64 overflow-auto rounded-lg bg-black/30 p-3 font-mono text-xs text-zinc-300">
                {JSON.stringify(step.output.data ?? step.output, null, 2).slice(0, 8000)}
              </pre>
              {step.output.artifacts && step.output.artifacts.length > 0 && (
                <div className="mt-2 text-xs text-violet-300">
                  Artifacts: {step.output.artifacts.join(', ')}
                </div>
              )}
            </div>
          )}
          {step.error && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-rose-400">Error</div>
              <pre className="overflow-auto rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                {step.error}
              </pre>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}

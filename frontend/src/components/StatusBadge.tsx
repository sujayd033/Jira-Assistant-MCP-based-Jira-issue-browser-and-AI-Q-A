import { cn } from '../lib/utils'
import type { TaskStatus, StepStatus } from '../types'

const styles: Record<string, string> = {
  pending: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  planning: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  running: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  paused: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  awaiting_approval: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  completed: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  failed: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
  cancelled: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  skipped: 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20',
}

export default function StatusBadge({ status, className }: { status: TaskStatus | StepStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        styles[status] ?? styles.pending,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full',
        status === 'running' || status === 'awaiting_approval' ? 'animate-pulse bg-current' : 'bg-current')} />
      {status.replace(/_/g, ' ')}
    </span>
  )
}

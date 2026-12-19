import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

export default function StatCard({
  label,
  value,
  icon,
  accent = 'violet',
  hint,
}: {
  label: string
  value: ReactNode
  icon?: ReactNode
  accent?: 'violet' | 'emerald' | 'rose' | 'amber' | 'sky'
  hint?: string
}) {
  const accents: Record<string, string> = {
    violet: 'from-violet-500/20 to-violet-500/5 text-violet-300',
    emerald: 'from-emerald-500/20 to-emerald-500/5 text-emerald-300',
    rose: 'from-rose-500/20 to-rose-500/5 text-rose-300',
    amber: 'from-amber-500/20 to-amber-500/5 text-amber-300',
    sky: 'from-sky-500/20 to-sky-500/5 text-sky-300',
  }
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5 backdrop-blur">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</div>
          <div className="mt-2 text-3xl font-bold text-white">{value}</div>
          {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
        </div>
        {icon && (
          <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br', accents[accent])}>
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}

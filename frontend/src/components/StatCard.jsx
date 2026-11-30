import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

function StatCard({ label, value, delta, tone = 'violet' }) {
  const colors = {
    violet: 'from-violet-400/15 to-violet-400/0 text-violet-300',
    emerald: 'from-emerald-400/15 to-emerald-400/0 text-emerald-300',
    amber: 'from-amber-400/15 to-amber-400/0 text-amber-300',
    fuchsia: 'from-fuchsia-400/15 to-fuchsia-400/0 text-fuchsia-300',
  }

  return (
    <article className={`rounded-2xl border border-violet-500/20 bg-gradient-to-br ${colors[tone]} p-5 shadow-lg shadow-black/10`}>
      <p className="text-sm text-violet-300">{label}</p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <h2 className="text-3xl font-semibold tracking-tight text-violet-50">{value}</h2>
        <span className="flex items-center gap-1 text-xs font-medium text-violet-300">
          {delta.includes('-') || delta.includes('Defective') || delta.includes('defect') ? (
            <ArrowDownRight size={15} className="text-amber-300" />
          ) : (
            <ArrowUpRight size={15} className="text-emerald-300" />
          )}
          {delta}
        </span>
      </div>
      <p className="mt-2 text-xs text-violet-400">Current shift · simulated sample data</p>
    </article>
  )
}

export default StatCard

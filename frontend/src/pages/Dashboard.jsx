import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import StatCard from '../components/StatCard.jsx'
import {
  dashboardStats,
  defectDistribution,
  inspectionActivity,
} from '../data/dashboard.js'

function ChartHeading({ title, detail }) {
  return (
    <div>
      <h2 className="text-base font-semibold text-violet-50">{title}</h2>
      <p className="mt-1 text-xs text-violet-400">{detail}</p>
    </div>
  )
}

function Dashboard() {
  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-500/20 bg-violet-950/60 p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Manufacturing line 04</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-violet-50">Quality command center</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-violet-300">
            Monitor inspection throughput, defect trends, and model confidence across the production shift.
          </p>
        </div>
        <div className="flex gap-2 text-xs text-violet-300">
          <span className="rounded-full border border-violet-500/30 px-3 py-1.5">Today</span>
          <span className="rounded-full bg-violet-400/10 px-3 py-1.5 text-violet-300">Live simulation</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardStats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5 xl:col-span-2">
          <ChartHeading
            title="Inspection activity"
            detail="Products inspected versus defective items by hour"
          />
          <div className="mt-6 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={inspectionActivity} margin={{ left: -18, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="inspected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="defective" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#312e81" vertical={false} />
                <XAxis dataKey="time" stroke="#a78bfa" tickLine={false} axisLine={false} />
                <YAxis stroke="#a78bfa" tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#120b24',
                    border: '1px solid #4c1d95',
                    borderRadius: '12px',
                    color: '#ede9fe',
                  }}
                />
                <Area type="monotone" dataKey="inspected" stroke="#8b5cf6" fill="url(#inspected)" strokeWidth={2} />
                <Area type="monotone" dataKey="defective" stroke="#fbbf24" fill="url(#defective)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex gap-5 text-xs text-violet-300">
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-violet-400" /> Inspected</span>
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-amber-400" /> Defective</span>
          </div>
        </article>

        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
          <ChartHeading title="Defect distribution" detail="Share of detected defect categories" />
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={defectDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="58%"
                  outerRadius="88%"
                  paddingAngle={3}
                  stroke="none"
                >
                  {defectDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#120b24',
                    border: '1px solid #4c1d95',
                    borderRadius: '12px',
                    color: '#ede9fe',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-3 text-xs text-violet-300">
            {defectDistribution.slice(0, 4).map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
                <span className="ml-auto text-violet-400">{item.value}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5 lg:col-span-2">
          <ChartHeading title="Line health" detail="Current simulated production line metrics" />
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['Throughput', '168 units/hr', '+8.4%'],
              ['False positive rate', '2.1%', '-0.6%'],
              ['Inspection latency', '184 ms', '-21 ms'],
            ].map(([label, value, change]) => (
              <div key={label} className="rounded-xl border border-violet-500/20 bg-violet-950/60 p-4">
                <p className="text-xs text-violet-400">{label}</p>
                <p className="mt-2 text-xl font-semibold text-violet-50">{value}</p>
                <p className="mt-1 text-xs text-emerald-400">{change} vs. last shift</p>
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-2xl border border-violet-500/20 bg-violet-400/5 p-5">
          <p className="text-sm font-semibold text-violet-200">Model readiness</p>
          <p className="mt-3 text-3xl font-semibold text-violet-50">Training required</p>
          <p className="mt-3 text-sm leading-6 text-violet-300">
            The UI is ready for real inference, but no trained weights are loaded in this environment.
          </p>
          <button type="button" className="mt-5 rounded-lg bg-violet-400 px-4 py-2 text-sm font-semibold text-violet-950 hover:bg-violet-300">
            View training guide
          </button>
        </article>
      </section>
    </div>
  )
}

export default Dashboard

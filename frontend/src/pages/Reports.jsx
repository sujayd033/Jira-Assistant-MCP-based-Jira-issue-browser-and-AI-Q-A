import { Download, FileSpreadsheet, FileText } from 'lucide-react'

const reports = [
  {
    title: 'Daily quality summary',
    description: 'Inspection totals, defect rate, yield, and line-level performance for the selected shift.',
    type: 'PDF',
    icon: FileText,
    available: false,
  },
  {
    title: 'Defect analysis export',
    description: 'Category distribution, confidence ranges, and repeat defect trends for engineering review.',
    type: 'PDF',
    icon: FileText,
    available: false,
  },
  {
    title: 'Inspection records export',
    description: 'Tabular inspection history with timestamps, defect labels, confidence scores, and model metadata.',
    type: 'CSV',
    icon: FileSpreadsheet,
    available: true,
  },
  {
    title: 'Shift audit package',
    description: 'Combined CSV and PDF artifacts for quality, production, and compliance review.',
    type: 'PDF + CSV',
    icon: Download,
    available: false,
  },
]

function Reports() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Reporting center</p>
        <h2 className="mt-2 text-xl font-semibold text-violet-50">Generate inspection reports</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-violet-300">
          Reports will be generated from persisted MongoDB inspection records and model metadata once the backend is connected.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {reports.map(({ title, description, type, icon: Icon, available }) => (
          <article key={title} className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300">
                <Icon size={20} />
              </div>
              <span className="rounded-full border border-violet-500/30 px-2.5 py-1 text-xs text-violet-300">{type}</span>
            </div>
            <h3 className="mt-5 text-base font-semibold text-violet-50">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-violet-300">{description}</p>
            <button
              type="button"
              disabled={!available}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-violet-400 px-3.5 py-2 text-sm font-semibold text-violet-950 transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:bg-violet-800 disabled:text-violet-400"
            >
              <Download size={16} />
              {available ? 'Download sample CSV' : 'Requires backend'}
            </button>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
        <h3 className="text-sm font-semibold text-amber-200">Phase 1 reporting scope</h3>
        <p className="mt-2 text-sm leading-6 text-violet-300">
          The report UI and sample data are in place. CSV generation will be wired to authenticated inspection exports, and PDF rendering will use reportlab or WeasyPrint after persistence is implemented.
        </p>
      </section>
    </div>
  )
}

export default Reports

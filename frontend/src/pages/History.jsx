import { useMemo, useState } from 'react'
import { Download, Eye, Search } from 'lucide-react'
import { inspectionRecords } from '../data/dashboard.js'

const statusStyles = {
  Good: 'bg-emerald-400/10 text-emerald-300',
  Defective: 'bg-rose-400/10 text-rose-300',
  'Review required': 'bg-amber-400/10 text-amber-300',
}

function History() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All')

  const filteredRecords = useMemo(() => {
    return inspectionRecords.filter((record) => {
      const matchesQuery = `${record.id} ${record.product} ${record.defectType} ${record.model}`
        .toLowerCase()
        .includes(query.toLowerCase())
      const matchesStatus = status === 'All' || record.status === status
      return matchesQuery && matchesStatus
    })
  }, [query, status])

  return (
    <section className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Inspection records</p>
          <h2 className="mt-2 text-xl font-semibold text-violet-50">History & traceability</h2>
          <p className="mt-2 text-sm text-violet-300">Search inspection records once MongoDB persistence is connected.</p>
        </div>
        <button type="button" className="inline-flex items-center gap-2 self-start rounded-lg border border-violet-500/30 px-3 py-2 text-sm font-medium text-violet-200 hover:bg-violet-800">
          <Download size={16} /> Export sample CSV
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-violet-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search product, defect, record ID..."
            className="w-full rounded-xl border border-violet-500/20 bg-violet-950 py-2.5 pl-10 pr-4 text-sm text-violet-50 outline-none placeholder:text-violet-500 focus:border-violet-400/60"
          />
        </label>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-violet-500/20 bg-violet-950 px-4 py-2.5 text-sm text-violet-200 outline-none focus:border-violet-400/60"
        >
          {['All', 'Good', 'Defective', 'Review required'].map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead>
            <tr className="border-b border-violet-500/20 text-xs uppercase tracking-[0.12em] text-violet-400">
              <th className="pb-3 pr-4 font-medium">Record</th>
              <th className="pb-3 pr-4 font-medium">Product</th>
              <th className="pb-3 pr-4 font-medium">Timestamp</th>
              <th className="pb-3 pr-4 font-medium">Defect</th>
              <th className="pb-3 pr-4 font-medium">Confidence</th>
              <th className="pb-3 pr-4 font-medium">Status</th>
              <th className="pb-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-violet-500/20">
            {filteredRecords.map((record) => (
              <tr key={record.id} className="text-violet-200">
                <td className="py-4 pr-4 font-medium text-violet-50">{record.id}</td>
                <td className="py-4 pr-4">{record.product}</td>
                <td className="py-4 pr-4 text-violet-300">{record.timestamp}</td>
                <td className="py-4 pr-4">{record.defectType}</td>
                <td className="py-4 pr-4">{record.confidence}</td>
                <td className="py-4 pr-4">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[record.status]}`}>
                    {record.status}
                  </span>
                </td>
                <td className="py-4">
                  <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/20 px-2.5 py-1.5 text-xs text-violet-200 hover:bg-violet-800">
                    <Eye size={14} /> View
                  </button>
                </td>
              </tr>
            ))}
            {filteredRecords.length === 0 && (
              <tr>
                <td colSpan="7" className="py-10 text-center text-sm text-violet-400">
                  No records match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default History

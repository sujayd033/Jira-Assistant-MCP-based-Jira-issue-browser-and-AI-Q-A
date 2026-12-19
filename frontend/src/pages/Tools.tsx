import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Wrench, ShieldAlert, Power, PowerOff, AlertTriangle } from 'lucide-react'
import { api } from '../lib/api'
import { useToast } from '../components/Toast'
import type { ToolInfo } from '../types'

export default function Tools() {
  const [tools, setTools] = useState<ToolInfo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const toast = useToast()

  const load = () =>
    api
      .listTools()
      .then(setTools)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  const toggle = async (t: ToolInfo) => {
    try {
      await api.toggleTool(t.name, !t.enabled)
      setTools((ts) => ts.map((x) => (x.name === t.name ? { ...x, enabled: !t.enabled } : x)))
      toast.success(`${t.name} ${t.enabled ? 'disabled' : 'enabled'}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Toggle failed')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Tool Management</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Tools the agent can use. Sensitive tools always require human approval before running.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</div>
      )}

      {loading ? (
        <div className="text-sm text-zinc-500">Loading tools…</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {tools.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02 }}
              className={`rounded-2xl border p-4 ${
                t.enabled ? 'border-white/5 bg-white/[0.03]' : 'border-white/5 bg-white/[0.01] opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15">
                    <Wrench className="h-4 w-4 text-violet-300" />
                  </div>
                  <div>
                    <code className="text-sm font-semibold text-white">{t.name}</code>
                    <div className="mt-0.5 flex gap-1.5">
                      {t.requires_approval && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          <ShieldAlert className="h-3 w-3" /> approval
                        </span>
                      )}
                      {!t.available && (
                        <span className="flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                          <AlertTriangle className="h-3 w-3" /> unavailable
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => toggle(t)}
                  disabled={!t.available}
                  className={`rounded-lg p-2 transition ${
                    t.enabled
                      ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-zinc-500/15 text-zinc-400 hover:bg-zinc-500/25'
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                  title={t.enabled ? 'Disable' : 'Enable'}
                >
                  {t.enabled ? <Power className="h-4 w-4" /> : <PowerOff className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">{t.description}</p>
              {t.availability_note && (
                <p className="mt-2 text-[11px] text-amber-300/80">{t.availability_note}</p>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

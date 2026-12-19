import { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Server, Cpu, Database, KeyRound, Gauge } from 'lucide-react'
import { api } from '../lib/api'
import type { Health } from '../types'

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-3 last:border-0">
      <div className="flex items-center gap-3 text-sm text-zinc-400">
        {icon}
        {label}
      </div>
      <div className="text-sm font-medium text-zinc-200">{value}</div>
    </div>
  )
}

export default function Settings() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.health().then(setHealth).catch((e) => setError(e.message))
  }, [])

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Server-side configuration lives in <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">backend/.env</code> — see the README for all variables.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          Backend unreachable: {error}
        </div>
      )}

      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
        <div className="mb-2 flex items-center gap-2">
          <Server className="h-4 w-4 text-violet-300" />
          <h2 className="text-sm font-semibold text-white">Backend Status</h2>
        </div>
        {health ? (
          <>
            <Row icon={<Gauge className="h-4 w-4" />} label="Status" value={health.status} />
            <Row icon={<Database className="h-4 w-4" />} label="Database" value={health.database} />
            <Row icon={<Cpu className="h-4 w-4" />} label="Environment" value={health.environment} />
          </>
        ) : (
          <p className="text-sm text-zinc-500">Loading…</p>
        )}
      </div>

      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
        <div className="mb-2 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-violet-300" />
          <h2 className="text-sm font-semibold text-white">AI Provider</h2>
        </div>
        {health ? (
          <>
            <Row icon={<SettingsIcon className="h-4 w-4" />} label="Provider" value={health.llm_provider} />
            <Row
              icon={<KeyRound className="h-4 w-4" />}
              label="API key configured"
              value={health.llm_available ? 'Yes' : 'No — rule-based planner fallback active'}
            />
            {!health.llm_available && (
              <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Set <code>OPENAI_API_KEY</code> (or another provider key) in <code>backend/.env</code> and restart
                the API to enable LLM-powered planning. Until then a deterministic fallback planner is used.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-zinc-500">Loading…</p>
        )}
      </div>

      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
        <h2 className="mb-2 text-sm font-semibold text-white">Execution Preferences</h2>
        <p className="text-xs leading-relaxed text-zinc-500">
          Retries (max 3), step/task timeouts, the file workspace directory, browser domain allowlist and
          SMTP settings are configured via environment variables. Restart the backend after changing{' '}
          <code className="rounded bg-white/10 px-1 font-mono">.env</code>.
        </p>
        <ul className="mt-3 space-y-1.5 text-xs text-zinc-400">
          <li>· <code className="font-mono">MAX_RETRIES</code> — retry attempts per step (default 3)</li>
          <li>· <code className="font-mono">STEP_TIMEOUT_SECONDS</code> / <code className="font-mono">TASK_TIMEOUT_SECONDS</code></li>
          <li>· <code className="font-mono">WORKSPACE_DIR</code> — sandbox root for file/CSV tools</li>
          <li>· <code className="font-mono">ALLOWED_BROWSER_DOMAINS</code> — browser tool allowlist</li>
        </ul>
      </div>
    </div>
  )
}

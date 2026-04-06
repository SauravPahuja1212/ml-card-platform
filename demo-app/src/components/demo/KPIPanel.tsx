import { useEffect, useMemo, useState } from 'react'
import { useAISession } from 'ai-sdk'

type SummaryResponse = {
  totalSessions: number
  completions: number
  dropOffs: number
  conversionRate: number
}

type UpliftResponse = {
  baseline: { sessions: number; conversionRate: number }
  assisted: { sessions: number; conversionRate: number }
  uplift: { absolute: number; relative: number | null }
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

function KPIChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm font-semibold text-slate-900">{value}</p>
    </div>
  )
}

export function KPIPanel() {
  const { tenantId } = useAISession()
  const [summary, setSummary] = useState<SummaryResponse | null>(null)
  const [uplift, setUplift] = useState<UpliftResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const baseUrl = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000'

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [summaryResp, upliftResp] = await Promise.all([
          fetch(`${baseUrl}/analytics/summary?tenantId=${encodeURIComponent(tenantId)}&windowHours=168`),
          fetch(`${baseUrl}/analytics/uplift?tenantId=${encodeURIComponent(tenantId)}&windowHours=168&decisionType=auto`),
        ])
        if (!summaryResp.ok || !upliftResp.ok) {
          throw new Error('analytics unavailable')
        }
        const [summaryJson, upliftJson] = await Promise.all([
          summaryResp.json() as Promise<SummaryResponse>,
          upliftResp.json() as Promise<UpliftResponse>,
        ])
        if (cancelled) return
        setSummary(summaryJson)
        setUplift(upliftJson)
      } catch {
        if (cancelled) return
        setError('No analytics yet')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    const timer = setInterval(() => { void load() }, 10000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [baseUrl, tenantId])

  const upliftLabel = useMemo(() => {
    if (!uplift) return '—'
    const absolute = uplift.uplift.absolute
    const sign = absolute >= 0 ? '+' : ''
    return `${sign}${pct(absolute)}`
  }, [uplift])

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
        KPI Snapshot (7d)
      </p>

      {loading && <p className="text-xs text-slate-400 italic">Loading analytics...</p>}
      {error && !loading && <p className="text-xs text-slate-400 italic">{error}</p>}

      {!loading && !error && summary && uplift && (
        <div className="grid grid-cols-2 gap-2">
          <KPIChip label="Sessions" value={String(summary.totalSessions)} />
          <KPIChip label="Conversion" value={pct(summary.conversionRate)} />
          <KPIChip label="Baseline CVR" value={pct(uplift.baseline.conversionRate)} />
          <KPIChip label="AI Assisted CVR" value={pct(uplift.assisted.conversionRate)} />
          <KPIChip label="Uplift" value={upliftLabel} />
          <KPIChip label="Drop Offs" value={String(summary.dropOffs)} />
        </div>
      )}
    </div>
  )
}

import type { DecisionResponse } from '../../types'

interface DecisionPanelProps {
  decision: DecisionResponse | null
  activeField?: string | null
  aiEnabled?: boolean
}

const ACTION_COLORS: Record<string, string> = {
  SHOW_TOOLTIP:  'text-blue-700 bg-blue-50 border-blue-200',
  MARK_OPTIONAL: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  COLLAPSE_SECTION: 'text-violet-700 bg-violet-50 border-violet-200',
  SHOW_CARD_FIT: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  SHOW_SAVE_RESUME: 'text-amber-700 bg-amber-50 border-amber-200',
  SHOW_QUALITY_HINT: 'text-cyan-700 bg-cyan-50 border-cyan-200',
  SHOW_HELP:     'text-blue-700 bg-blue-50 border-blue-200',
  SIMPLIFY_FORM: 'text-purple-700 bg-purple-50 border-purple-200',
  SHOW_NUDGE:    'text-amber-700 bg-amber-50 border-amber-200',
  NO_ACTION:     'text-slate-600 bg-slate-50 border-slate-200',
  show_help:     'text-blue-700 bg-blue-50 border-blue-200',
  intervene:     'text-purple-700 bg-purple-50 border-purple-200',
  show_nudge:    'text-amber-700 bg-amber-50 border-amber-200',
  continue:      'text-slate-600 bg-slate-50 border-slate-200',
}

const VARIANT_COLORS: Record<string, string> = {
  control:    'text-indigo-700 bg-indigo-50 border-indigo-200',
  simplified: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  formal:     'text-indigo-700 bg-indigo-50 border-indigo-200',
  friendly:   'text-emerald-700 bg-emerald-50 border-emerald-200',
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-xs text-slate-500 font-medium shrink-0">{label}</span>
      <span className="text-xs text-slate-800 text-right break-all">{value}</span>
    </div>
  )
}

function variantLabel(variant: string | null): string {
  if (!variant) return '—'
  if (variant === 'control' || variant === 'formal') return 'Variant A'
  if (variant === 'simplified' || variant === 'friendly') return 'Variant B'
  return variant
}

function DropOffGauge({ risk, level }: { risk: number; level: string | null }) {
  const pct = Math.round(risk * 100)
  const color =
    level === 'HIGH'   ? 'bg-red-500' :
    level === 'MEDIUM' ? 'bg-amber-400' :
                         'bg-green-500'
  const textColor =
    level === 'HIGH'   ? 'text-red-600' :
    level === 'MEDIUM' ? 'text-amber-600' :
                         'text-green-600'

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className={`text-xs font-bold ${textColor}`}>{pct}%</span>
        <span className={`text-xs font-semibold ${textColor}`}>{level ?? '—'}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function TopFactors({ factors }: { factors: Array<{ feature: string; impact: string }> }) {
  if (!Array.isArray(factors) || factors.length === 0) return null
  return (
    <div className="pt-2">
      <p className="text-xs text-slate-500 font-medium mb-1">Top Factors</p>
      <div className="flex flex-col gap-1">
        {factors.slice(0, 3).map((factor) => (
          <div key={`${factor.feature}:${factor.impact}`} className="flex items-center justify-between text-xs">
            <span className="font-mono text-slate-700">{factor.feature}</span>
            <span className="text-slate-500">{factor.impact}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function FeatureDump({ title, data }: { title: string; data: Record<string, unknown> }) {
  const entries = Object.entries(data || {}).filter(([, value]) => value !== null && value !== undefined)
  if (entries.length === 0) return null
  return (
    <div className="pt-2">
      <p className="text-xs text-slate-500 font-medium mb-1">{title}</p>
      <div className="flex flex-col gap-1 max-h-28 overflow-auto pr-1">
        {entries.slice(0, 8).map(([key, value]) => (
          <div key={key} className="flex items-center justify-between text-xs">
            <span className="font-mono text-slate-700">{key}</span>
            <span className="text-slate-500">{String(value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function DecisionPanel({ decision, activeField, aiEnabled = true }: DecisionPanelProps) {
  if (!aiEnabled) {
    return (
      <div data-testid="decision-panel" className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">AI Decision</p>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="w-2 h-2 rounded-full bg-slate-300" />
          AI is disabled — no interventions
        </div>
      </div>
    )
  }

  if (!decision) {
    return (
      <div data-testid="decision-panel" className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">AI Decision</p>
        {activeField && (
          <p className="text-xs text-slate-400 mb-2">
            Field: <span className="font-mono text-slate-600">{activeField}</span>
          </p>
        )}
        <p className="text-xs text-slate-400 italic">Waiting for decision...</p>
      </div>
    )
  }

  const actionColor = ACTION_COLORS[decision.action] ?? ACTION_COLORS['NO_ACTION']
  const latencyMs = decision.latency_ms ?? decision.metadata?.latencyMs ?? null
  const variant = decision.experiment_variant ?? null
  const variantColor = variant ? (VARIANT_COLORS[variant] ?? 'text-slate-600 bg-slate-50 border-slate-200') : ''
  const topFactors = Array.isArray(decision.metadata?.topFactors)
    ? (decision.metadata?.topFactors as Array<{ feature: string; impact: string }>)
    : []
  const personalizationLevel = typeof decision.metadata?.personalization_level === 'string'
    ? String(decision.metadata?.personalization_level)
    : null
  const evidenceSignals = Array.isArray(decision.metadata?.evidence_signals)
    ? (decision.metadata?.evidence_signals as string[])
    : []
  const confidenceBand = typeof decision.metadata?.confidenceBand === 'string'
    ? String(decision.metadata?.confidenceBand)
    : null
  const validationWarnings = Array.isArray(decision.metadata?.validation?.warnings)
    ? (decision.metadata?.validation?.warnings as string[])
    : []
  const rawFeatures =
    decision.metadata?.rawFeatures && typeof decision.metadata.rawFeatures === 'object'
      ? (decision.metadata.rawFeatures as Record<string, unknown>)
      : {}
  const derivedFeatures =
    decision.metadata?.derivedFeatures && typeof decision.metadata.derivedFeatures === 'object'
      ? (decision.metadata.derivedFeatures as Record<string, unknown>)
      : {}

  return (
    <div data-testid="decision-panel" className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">AI Decision</p>

      {/* Drop-off risk gauge — most prominent */}
      {decision.drop_off_risk !== null && decision.drop_off_risk !== undefined && (
        <div className="mb-3 pb-3 border-b border-slate-100">
          <p className="text-xs text-slate-500 font-medium mb-1">Drop-Off Risk</p>
          <DropOffGauge risk={decision.drop_off_risk} level={decision.drop_off_confidence ?? null} />
        </div>
      )}

      <div className="space-y-0">
        {activeField && (
          <Row
            label="Active Field"
            value={<span className="font-mono text-xs text-slate-600">{activeField}</span>}
          />
        )}
        <Row
          label="Action"
          value={
            <span className={`inline-block px-2 py-0.5 rounded-full border text-xs font-semibold ${actionColor}`}>
              {decision.action}
            </span>
          }
        />
        <Row label="Message" value={decision.message || '—'} />
        <Row
          label="ML Score"
          value={
            typeof decision.confidence === 'number'
              ? `${(decision.confidence * 100).toFixed(0)}%`
              : '—'
          }
        />
        {confidenceBand && <Row label="Score Band" value={confidenceBand} />}
        <Row label="Latency" value={typeof latencyMs === 'number' ? `${Math.round(latencyMs)} ms` : '—'} />
        <Row label="Model" value={decision.model_version || '—'} />
        <Row label="Rule ID" value={decision.rule_id || '—'} />
        {personalizationLevel && (
          <Row label="Personalization" value={personalizationLevel} />
        )}
        {evidenceSignals.length > 0 && (
          <Row label="Evidence" value={evidenceSignals.join(', ')} />
        )}
        <Row
          label="Experiment"
          value={
            variant ? (
              <span className={`inline-block px-2 py-0.5 rounded-full border text-xs font-semibold ${variantColor}`}>
                {variantLabel(variant)}
              </span>
            ) : '—'
          }
        />
        <Row
          label="Scope"
          value={
            decision.scope ? (
              <span className="font-mono text-xs text-slate-600">
                {decision.scope.type}
                {decision.scope.field ? ` › ${decision.scope.field}` : ''}
                {decision.scope.section ? ` (${decision.scope.section})` : ''}
              </span>
            ) : '—'
          }
        />
        <TopFactors factors={topFactors} />
        <FeatureDump title="Raw Features" data={rawFeatures} />
        <FeatureDump title="Derived Features" data={derivedFeatures} />
        {validationWarnings.length > 0 && (
          <Row label="Validation" value={validationWarnings.join(', ')} />
        )}
      </div>
    </div>
  )
}

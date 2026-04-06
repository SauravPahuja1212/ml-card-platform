import type { ScenarioType } from '../../types'
import { useScenarioSimulator } from '../../hooks/useScenarioSimulator'
import { useJourneyContext } from '../../contexts/JourneyContext'

interface ScenarioDef {
  value: ScenarioType
  label: string
  description: string
  badge: string
  badgeColor: string
}

const SCENARIOS: ScenarioDef[] = [
  {
    value: 'normal',
    label: 'Normal User',
    description: 'Steady typing with healthy completion outcome',
    badge: 'LOW RISK',
    badgeColor: 'bg-green-100 text-green-700',
  },
  {
    value: 'high-intent',
    label: 'High-Intent User',
    description: 'Fast typing, low friction, high completion propensity',
    badge: 'FAST TRACK',
    badgeColor: 'bg-blue-100 text-blue-700',
  },
  {
    value: 'premium-user',
    label: 'Premium User',
    description: 'Confident entry with premium preference signals',
    badge: 'PREMIUM',
    badgeColor: 'bg-indigo-100 text-indigo-700',
  },
  {
    value: 'hesitant',
    label: 'Hesitant User',
    description: 'Long dwell and low typing, typically low completion',
    badge: 'HELP',
    badgeColor: 'bg-amber-100 text-amber-700',
  },
  {
    value: 'error-prone',
    label: 'Error-Prone User',
    description: 'Backspace heavy behavior and likely quality intervention',
    badge: 'SIMPLIFY',
    badgeColor: 'bg-purple-100 text-purple-700',
  },
  {
    value: 'email-error-loop',
    label: 'Email Error Loop',
    description: 'Validation loop behavior with elevated drop-off risk',
    badge: 'EMAIL',
    badgeColor: 'bg-orange-100 text-orange-700',
  },
  {
    value: 'near-drop-off',
    label: 'Near Drop-Off',
    description: 'Inactivity pattern with deterministic drop-off outcome',
    badge: 'HIGH RISK',
    badgeColor: 'bg-red-100 text-red-700',
  },
]

export function ScenarioSelector() {
  const { activeScenario } = useJourneyContext()
  const { runScenario } = useScenarioSimulator()

  const active = SCENARIOS.find(s => s.value === activeScenario)

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
        Scenario Simulator
      </p>

      {/* Quick-trigger buttons */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {SCENARIOS.map(s => (
          <button
            key={s.value}
            onClick={() => runScenario(s.value)}
            title={s.description}
            className={[
              'text-xs px-2 py-0.5 rounded-full font-medium border transition-all',
              activeScenario === s.value
                ? 'ring-2 ring-offset-1 ring-blue-400 ' + s.badgeColor + ' border-transparent'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100',
            ].join(' ')}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Active scenario detail */}
      {active && (
        <div className="flex items-start gap-2 mt-2 pt-2 border-t border-slate-100">
          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${active.badgeColor} shrink-0`}>
            {active.badge}
          </span>
          <p className="text-xs text-slate-500 italic">{active.description}</p>
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-400">
        Each replay posts deterministic outcomes so KPI uplift updates in real time.
      </p>
    </div>
  )
}

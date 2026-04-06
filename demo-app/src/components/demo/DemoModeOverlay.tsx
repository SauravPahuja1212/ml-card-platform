import { useState } from 'react'
import { useAppContext } from '../../contexts/AppContext'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { AIBadge } from './AIBadge'
import { DecisionPanel } from './DecisionPanel'
import { ScenarioSelector } from './ScenarioSelector'
import { IntegrationShowcase } from './IntegrationShowcase'
import { KPIPanel } from './KPIPanel'

interface DemoModeOverlayProps {
  activeField?: string | null
}

export function DemoModeOverlay({ activeField }: DemoModeOverlayProps) {
  const { demoMode, aiEnabled, toggleAI } = useAppContext()
  const { decision } = useJourneyContext()
  const [showShowcase, setShowShowcase] = useState(false)

  if (!demoMode) return null

  return (
    <div className="fixed top-16 right-2 sm:top-16 sm:right-4 z-40 flex flex-col gap-3 w-64 sm:w-72 pointer-events-none">

      {/* AI Badge + controls row */}
      <div className="relative z-20 flex items-center justify-between pointer-events-auto">
        <AIBadge />
        <div className="flex items-center gap-2">
          {/* Integration showcase toggle */}
          <button
            onClick={() => setShowShowcase(s => !s)}
            title="How to integrate"
            className="text-xs px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors font-mono"
          >
            {'</>'}
          </button>
          {/* AI on/off toggle */}
          <button
            onClick={toggleAI}
            title={aiEnabled ? 'Disable AI' : 'Enable AI'}
            className={[
              'text-xs px-2 py-1 rounded-lg font-semibold transition-colors',
              aiEnabled
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-200 text-slate-600 hover:bg-slate-300',
            ].join(' ')}
          >
            AI {aiEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Integration showcase (collapsible) */}
      {showShowcase && (
        <div className="pointer-events-none">
          <IntegrationShowcase />
        </div>
      )}

      {/* Decision panel */}
      <div className="pointer-events-auto">
        <DecisionPanel decision={decision} activeField={activeField} aiEnabled={aiEnabled} />
      </div>

      {/* Scenario selector */}
      <div className="pointer-events-auto">
        <ScenarioSelector />
      </div>

      {/* KPI panel */}
      <div className="pointer-events-auto">
        <KPIPanel />
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useAppContext } from '../../contexts/AppContext'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { ProgressBar } from '../ui/ProgressBar'
import { NudgeBanner } from '../ui/NudgeBanner'
import { StepTransitionWrapper } from '../ui/StepTransitionWrapper'
import { PersonalDetailsStep } from '../steps/PersonalDetailsStep'
import { EmploymentDetailsStep } from '../steps/EmploymentDetailsStep'
import { IdentityDetailsStep } from '../steps/IdentityDetailsStep'
import { ReviewSubmitStep } from '../steps/ReviewSubmitStep'
import { DemoModeOverlay } from '../demo/DemoModeOverlay'
import { AIJourneyAdapterSurface } from '../adapter/AIJourneyAdapterSurface'
import { ActiveFieldContext } from '../../contexts/ActiveFieldContext'

const STEP_LABELS = ['Personal', 'Employment', 'Identity', 'Review']

function ActiveStep({ step }: { step: number }) {
  switch (step) {
    case 1: return <PersonalDetailsStep />
    case 2: return <EmploymentDetailsStep />
    case 3: return <IdentityDetailsStep />
    case 4: return <ReviewSubmitStep />
    default: return <PersonalDetailsStep />
  }
}

export function JourneyShell() {
  const { market } = useAppContext()
  const { currentStep, adaptation, dispatch } = useJourneyContext()
  const [activeField, setActiveField] = useState<string | null>(null)

  const showNudge =
    adaptation?.action === 'SHOW_NUDGE' && !adaptation?.nudgeDismissed

  useEffect(() => {
    if (!adaptation) return
    if (adaptation.action === 'SHOW_NUDGE') return
    const timeout = setTimeout(() => {
      dispatch({ type: 'CLEAR_DECISION', withCooldown: true })
    }, 7000)
    return () => clearTimeout(timeout)
  }, [adaptation, dispatch])

  return (
    <ActiveFieldContext.Provider value={{ activeField, setActiveField }}>
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center">
                <span className="text-white font-bold text-xs">A</span>
              </div>
              <span className="font-semibold text-slate-800 text-base">AmexDemo</span>
            </div>
            {market && (
              <span className="text-sm text-slate-500 font-medium">
                {market.label}
              </span>
            )}
          </div>
        </header>

        {/* Progress */}
        <div className="bg-white border-b border-slate-100 py-4">
          <div className="max-w-2xl mx-auto px-4">
            <ProgressBar
              currentStep={currentStep}
              totalSteps={4}
              stepLabels={STEP_LABELS}
            />
          </div>
        </div>

        {/* Main content */}
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col gap-4">
          {/* Central adapter mount slot (pre-form card-fit + in-form AI assistance). */}
          <AIJourneyAdapterSurface />

          {showNudge && (
            <NudgeBanner
              message="You're almost done! Complete now for faster approval"
              onDismiss={() => dispatch({ type: 'DISMISS_NUDGE' })}
            />
          )}

          <StepTransitionWrapper stepKey={currentStep}>
            <ActiveStep step={currentStep} />
          </StepTransitionWrapper>
        </main>

        <DemoModeOverlay activeField={activeField} />
      </div>
    </ActiveFieldContext.Provider>
  )
}

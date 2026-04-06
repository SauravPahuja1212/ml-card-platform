interface ProgressBarProps {
  currentStep: number
  totalSteps: number
  stepLabels?: string[]
}

export function ProgressBar({ currentStep, totalSteps, stepLabels }: ProgressBarProps) {
  return (
    <div className="flex items-start w-full px-2">
      {Array.from({ length: totalSteps }, (_, i) => {
        const step = i + 1
        const isCompleted = step < currentStep
        const isActive = step === currentStep

        return (
          <div key={step} className="flex flex-1 flex-col items-center">
            <div className="flex w-full items-center">
              {/* Connector line before */}
              {step > 1 && (
                <div
                  className={[
                    'h-0.5 flex-1 transition-colors duration-300',
                    isCompleted || isActive ? 'bg-blue-500' : 'bg-gray-200',
                  ].join(' ')}
                />
              )}

              {/* Step circle */}
              <div
                className={[
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300',
                  isCompleted
                    ? 'bg-blue-500 text-white'
                    : isActive
                    ? 'border-2 border-blue-500 bg-white text-blue-600'
                    : 'bg-gray-100 text-gray-400 border border-gray-200',
                ].join(' ')}
                aria-label={
                  isCompleted
                    ? `Step ${step} completed`
                    : isActive
                    ? `Step ${step} active`
                    : `Step ${step} upcoming`
                }
              >
                {isCompleted ? (
                  <span aria-hidden="true">✓</span>
                ) : (
                  <span>{step}</span>
                )}
              </div>

              {/* Connector line after */}
              {step < totalSteps && (
                <div
                  className={[
                    'h-0.5 flex-1 transition-colors duration-300',
                    isCompleted ? 'bg-blue-500' : 'bg-gray-200',
                  ].join(' ')}
                />
              )}
            </div>

            {/* Step label */}
            {stepLabels?.[i] && (
              <span
                className={[
                  'mt-1 text-center text-xs transition-colors duration-300',
                  isActive ? 'font-semibold text-blue-600' : 'text-gray-400',
                ].join(' ')}
              >
                {stepLabels[i]}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

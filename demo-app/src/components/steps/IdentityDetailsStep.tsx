import { useState } from 'react'
import { FormField } from '../ui/FormField'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { useAppContext } from '../../contexts/AppContext'
import { useFieldTracker } from '../../hooks/useFieldTracker'

export function IdentityDetailsStep() {
  const { formData, dispatch, adaptation } = useJourneyContext()
  const { demoMode, market } = useAppContext()
  const { identity } = formData

  const [errors, setErrors] = useState<Record<string, string>>({})

  const fieldLabel = market?.identityFieldLabel ?? 'Identity Number'
  const fieldPlaceholder = market?.identityFieldPlaceholder ?? 'Enter your identity number'

  const identityTracker = useFieldTracker('identityNumber')

  function isHighlighted() {
    return demoMode && adaptation?.triggerFieldId === 'identityNumber'
  }

  function getHelpText() {
    if (
      adaptation?.action === 'SHOW_TOOLTIP' &&
      adaptation?.triggerFieldId === 'identityNumber'
    ) {
      return adaptation.helpText ?? undefined
    }
    return undefined
  }

  function validate() {
    const newErrors: Record<string, string> = {}
    if (!identity.identityNumber.trim()) {
      newErrors.identityNumber = `${fieldLabel} is required`
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function handleNext() {
    if (validate()) {
      dispatch({ type: 'NEXT_STEP' })
    }
  }

  function handleBack() {
    dispatch({ type: 'PREV_STEP' })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Identity Verification</h2>
        <p className="mt-1 text-sm text-gray-500">We need to verify your identity</p>
      </div>

      <div className="flex flex-col gap-4">
        <FormField
          id="identityNumber"
          label={fieldLabel}
          value={identity.identityNumber}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'identity', field: 'identityNumber', value: v })
            identityTracker.handlers.onChange(v)
            if (errors.identityNumber) setErrors(prev => ({ ...prev, identityNumber: '' }))
          }}
          onFocus={() => { identityTracker.handlers.onFocus() }}
          onBlur={() => { identityTracker.handlers.onBlur() }}
          onKeyDown={(e) => identityTracker.handlers.onKeyDown(e)}
          error={errors.identityNumber}
          highlighted={isHighlighted()}
          helpText={getHelpText()}
          placeholder={fieldPlaceholder}
        />
      </div>

      <div className="flex justify-between pt-2">
        <button
          onClick={handleBack}
          className="rounded-lg border border-gray-300 bg-white px-6 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          Back
        </button>
        <button
          onClick={handleNext}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  )
}

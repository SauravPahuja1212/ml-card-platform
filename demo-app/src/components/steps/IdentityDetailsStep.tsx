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
  const addressTracker = useFieldTracker('addressLine1')
  const cityTracker = useFieldTracker('city')
  const residencyTracker = useFieldTracker('residencyStatus')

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

        <FormField
          id="addressLine1"
          label="Address Line 1"
          optional
          value={identity.addressLine1}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'identity', field: 'addressLine1', value: v })
            addressTracker.handlers.onChange(v)
          }}
          onFocus={() => { addressTracker.handlers.onFocus() }}
          onBlur={() => { addressTracker.handlers.onBlur() }}
          onKeyDown={(e) => addressTracker.handlers.onKeyDown(e)}
          placeholder="Enter your address"
        />

        <FormField
          id="city"
          label="City"
          optional
          value={identity.city}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'identity', field: 'city', value: v })
            cityTracker.handlers.onChange(v)
          }}
          onFocus={() => { cityTracker.handlers.onFocus() }}
          onBlur={() => { cityTracker.handlers.onBlur() }}
          onKeyDown={(e) => cityTracker.handlers.onKeyDown(e)}
          placeholder="Enter your city"
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="residencyStatus" className="text-sm font-medium text-gray-700">
            Residency Status <span className="ml-1 text-xs font-normal text-gray-400">(Optional)</span>
          </label>
          <select
            id="residencyStatus"
            value={identity.residencyStatus}
            onChange={(e) => {
              const value = e.target.value
              dispatch({ type: 'UPDATE_FIELD', step: 'identity', field: 'residencyStatus', value })
              residencyTracker.handlers.onChange(value)
            }}
            onFocus={() => residencyTracker.handlers.onFocus()}
            onBlur={() => residencyTracker.handlers.onBlur()}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition-all duration-150 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select status</option>
            <option value="citizen">Citizen</option>
            <option value="permanent_resident">Permanent resident</option>
            <option value="work_visa">Work visa</option>
            <option value="student_visa">Student visa</option>
          </select>
        </div>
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

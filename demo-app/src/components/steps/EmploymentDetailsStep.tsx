import { useState } from 'react'
import { FormField } from '../ui/FormField'
import { CollapsibleSection } from '../ui/CollapsibleSection'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { useAppContext } from '../../contexts/AppContext'
import { useFieldTracker } from '../../hooks/useFieldTracker'

export function EmploymentDetailsStep() {
  const { formData, dispatch, adaptation } = useJourneyContext()
  const { demoMode, market } = useAppContext()
  const { employment } = formData

  const [errors, setErrors] = useState<Record<string, string>>({})

  const currencySymbol = market?.currencySymbol ?? '$'

  const employerTracker = useFieldTracker('employerName')
  const incomeTracker = useFieldTracker('annualIncome')

  function isHighlighted(fieldId: string) {
    return demoMode && adaptation?.triggerFieldId === fieldId
  }

  function getHelpText(fieldId: string) {
    if (adaptation?.action === 'SHOW_TOOLTIP' && adaptation?.triggerFieldId === fieldId) {
      return adaptation.helpText ?? undefined
    }
    return undefined
  }

  // Progressive UX levels — never abruptly remove fields
  const action = adaptation?.action
  const isEmployerField = adaptation?.triggerFieldId === 'employerName' || adaptation?.scope?.section === 'employment'

  // Level 2: MARK_OPTIONAL — keep visible, label as skippable
  const markEmployerOptional = action === 'MARK_OPTIONAL' && isEmployerField
  // Level 3: COLLAPSE_SECTION — collapse the optional section
  const collapseSection = action === 'COLLAPSE_SECTION' && isEmployerField

  function validate() {
    const newErrors: Record<string, string> = {}
    // Skip employer validation if it's been marked optional
    if (!markEmployerOptional && !collapseSection && !employment.employerName.trim()) {
      newErrors.employerName = 'Employer name is required'
    }
    if (!employment.annualIncome.trim()) newErrors.annualIncome = 'Annual income is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function handleNext() {
    if (validate()) dispatch({ type: 'NEXT_STEP' })
  }

  function handleBack() {
    dispatch({ type: 'PREV_STEP' })
  }

  const employerField = (
    <FormField
      id="employerName"
      label="Employer Name"
      value={employment.employerName}
      optional
      // Level 2: mark optional instead of hiding
      markOptional={markEmployerOptional}
      onChange={(v) => {
        dispatch({ type: 'UPDATE_FIELD', step: 'employment', field: 'employerName', value: v })
        employerTracker.handlers.onChange(v)
        if (errors.employerName) setErrors(prev => ({ ...prev, employerName: '' }))
      }}
      onFocus={() => { employerTracker.handlers.onFocus() }}
      onBlur={() => { employerTracker.handlers.onBlur() }}
      onKeyDown={(e) => employerTracker.handlers.onKeyDown(e)}
      error={errors.employerName}
      highlighted={isHighlighted('employerName')}
      helpText={getHelpText('employerName')}
      placeholder="Enter your employer's name"
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Employment Details</h2>
        <p className="mt-1 text-sm text-gray-500">Tell us about your employment</p>
      </div>

      <div className="flex flex-col gap-4">
        {/* Level 3: COLLAPSE_SECTION — wrap employer in collapsible */}
        {collapseSection ? (
          <CollapsibleSection
            title="Employer Details"
            collapsed
            collapseReason="Optional — you can fill this later"
          >
            {employerField}
          </CollapsibleSection>
        ) : (
          employerField
        )}

        <FormField
          id="annualIncome"
          label={`Annual Income (${currencySymbol})`}
          type="number"
          value={employment.annualIncome}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'employment', field: 'annualIncome', value: v })
            incomeTracker.handlers.onChange(v)
            incomeTracker.requestDecision({ immediate: true, force: true })
            if (errors.annualIncome) setErrors(prev => ({ ...prev, annualIncome: '' }))
          }}
          onFocus={() => { incomeTracker.handlers.onFocus() }}
          onBlur={() => { incomeTracker.handlers.onBlur() }}
          onKeyDown={(e) => incomeTracker.handlers.onKeyDown(e)}
          error={errors.annualIncome}
          highlighted={isHighlighted('annualIncome')}
          helpText={getHelpText('annualIncome')}
          placeholder={`Enter annual income in ${currencySymbol}`}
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

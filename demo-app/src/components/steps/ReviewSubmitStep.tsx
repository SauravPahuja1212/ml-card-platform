import React from 'react'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { useAppContext } from '../../contexts/AppContext'

interface ReviewRowProps {
  label: string
  value: string
}

function ReviewRow({ label, value }: ReviewRowProps) {
  return (
    <div className="flex justify-between py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900 text-right max-w-[60%] break-words">
        {value || <span className="text-gray-400 italic">Not provided</span>}
      </span>
    </div>
  )
}

interface SectionProps {
  title: string
  children: React.ReactNode
}

function Section({ title, children }: SectionProps) {
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
      <div className="bg-white px-4 py-3 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{title}</h3>
      </div>
      <div className="px-4 py-1">{children}</div>
    </div>
  )
}

export function ReviewSubmitStep() {
  const { formData, dispatch } = useJourneyContext()
  const { market } = useAppContext()

  const { personal, employment, identity } = formData
  const currencySymbol = market?.currencySymbol ?? '$'
  const identityLabel = market?.identityFieldLabel ?? 'Identity Number'

  function handleSubmit() {
    dispatch({ type: 'SUBMIT' })
  }

  function handleBack() {
    dispatch({ type: 'PREV_STEP' })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Review Your Application</h2>
        <p className="mt-1 text-sm text-gray-500">
          Please review your details before submitting
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <Section title="Personal Details">
          <ReviewRow label="First Name" value={personal.firstName} />
          <ReviewRow label="Last Name" value={personal.lastName} />
          <ReviewRow label="Email Address" value={personal.email} />
          <ReviewRow label="Phone Number" value={personal.phone} />
        </Section>

        <Section title="Employment Details">
          <ReviewRow label="Employer Name" value={employment.employerName} />
          <ReviewRow
            label={`Annual Income (${currencySymbol})`}
            value={
              employment.annualIncome
                ? `${currencySymbol}${Number(employment.annualIncome).toLocaleString()}`
                : ''
            }
          />
        </Section>

        <Section title="Identity Details">
          <ReviewRow label={identityLabel} value={identity.identityNumber} />
        </Section>
      </div>

      <p className="text-xs text-gray-400 text-center">
        By submitting, you confirm all information provided is accurate.
      </p>

      <div className="flex justify-between pt-2">
        <button
          onClick={handleBack}
          className="rounded-lg border border-gray-300 bg-white px-6 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          Back
        </button>
        <button
          onClick={handleSubmit}
          className="rounded-lg bg-green-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors"
        >
          Submit Application
        </button>
      </div>
    </div>
  )
}

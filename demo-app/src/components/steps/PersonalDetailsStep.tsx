import { useState } from 'react'
import { FormField } from '../ui/FormField'
import { useJourneyContext } from '../../contexts/JourneyContext'
import { useAppContext } from '../../contexts/AppContext'
import { useFieldTracker } from '../../hooks/useFieldTracker'

export function PersonalDetailsStep() {
  const { formData, dispatch, adaptation } = useJourneyContext()
  const { demoMode } = useAppContext()
  const { personal } = formData

  const [errors, setErrors] = useState<Record<string, string>>({})

  // Field trackers
  const firstNameTracker = useFieldTracker('firstName')
  const lastNameTracker = useFieldTracker('lastName')
  const emailTracker = useFieldTracker('email')
  const phoneTracker = useFieldTracker('phone')
  const dobTracker = useFieldTracker('dateOfBirth')
  const postcodeTracker = useFieldTracker('postcode')

  function isHighlighted(fieldId: string) {
    return demoMode && adaptation?.triggerFieldId === fieldId
  }

  function getHelpText(fieldId: string) {
    if (
      adaptation?.action === 'SHOW_TOOLTIP' &&
      adaptation?.triggerFieldId === fieldId
    ) {
      return adaptation.helpText ?? undefined
    }
    return undefined
  }

  function validate() {
    const newErrors: Record<string, string> = {}
    if (!personal.firstName.trim()) newErrors.firstName = 'First name is required'
    if (!personal.lastName.trim()) newErrors.lastName = 'Last name is required'
    if (!personal.email.trim()) {
      newErrors.email = 'Email address is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personal.email)) {
      newErrors.email = 'Please enter a valid email address'
      emailTracker.incrementErrors()
    }
    if (!personal.phone.trim()) newErrors.phone = 'Phone number is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function handleNext() {
    if (validate()) {
      dispatch({ type: 'NEXT_STEP' })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Personal Details</h2>
        <p className="mt-1 text-sm text-gray-500">Tell us a bit about yourself</p>
      </div>

      <div className="flex flex-col gap-4">
        <FormField
          id="firstName"
          label="First Name"
          value={personal.firstName}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'firstName', value: v })
            firstNameTracker.handlers.onChange(v)
            if (errors.firstName) setErrors(prev => ({ ...prev, firstName: '' }))
          }}
          onFocus={() => { firstNameTracker.handlers.onFocus() }}
          onBlur={() => { firstNameTracker.handlers.onBlur() }}
          onKeyDown={(e) => firstNameTracker.handlers.onKeyDown(e)}
          error={errors.firstName}
          highlighted={isHighlighted('firstName')}
          helpText={getHelpText('firstName')}
          placeholder="Enter your first name"
        />

        <FormField
          id="lastName"
          label="Last Name"
          value={personal.lastName}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'lastName', value: v })
            lastNameTracker.handlers.onChange(v)
            if (errors.lastName) setErrors(prev => ({ ...prev, lastName: '' }))
          }}
          onFocus={() => { lastNameTracker.handlers.onFocus() }}
          onBlur={() => { lastNameTracker.handlers.onBlur() }}
          onKeyDown={(e) => lastNameTracker.handlers.onKeyDown(e)}
          error={errors.lastName}
          highlighted={isHighlighted('lastName')}
          helpText={getHelpText('lastName')}
          placeholder="Enter your last name"
        />

        <FormField
          id="email"
          label="Email Address"
          type="email"
          value={personal.email}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'email', value: v })
            emailTracker.handlers.onChange(v)
            // Trigger decision if email looks invalid and has errors accumulated
            const metrics = emailTracker.getMetrics()
            if ((metrics.errors ?? 0) >= 2) {
              emailTracker.requestDecision({ immediate: true, force: true })
            }
            if (errors.email) setErrors(prev => ({ ...prev, email: '' }))
          }}
          onFocus={() => { emailTracker.handlers.onFocus() }}
          onBlur={() => { emailTracker.handlers.onBlur() }}
          onKeyDown={(e) => emailTracker.handlers.onKeyDown(e)}
          error={errors.email}
          highlighted={isHighlighted('email')}
          helpText={getHelpText('email')}
          placeholder="you@example.com"
        />

        <FormField
          id="phone"
          label="Phone Number"
          type="tel"
          value={personal.phone}
          optional
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'phone', value: v })
            phoneTracker.handlers.onChange(v)
            if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }))
          }}
          onFocus={() => { phoneTracker.handlers.onFocus() }}
          onBlur={() => { phoneTracker.handlers.onBlur() }}
          onKeyDown={(e) => phoneTracker.handlers.onKeyDown(e)}
          error={errors.phone}
          highlighted={isHighlighted('phone')}
          helpText={getHelpText('phone')}
          placeholder="+1 (555) 000-0000"
        />

        <FormField
          id="dateOfBirth"
          label="Date of Birth"
          optional
          value={personal.dateOfBirth}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'dateOfBirth', value: v })
            dobTracker.handlers.onChange(v)
          }}
          onFocus={() => { dobTracker.handlers.onFocus() }}
          onBlur={() => { dobTracker.handlers.onBlur() }}
          onKeyDown={(e) => dobTracker.handlers.onKeyDown(e)}
          highlighted={isHighlighted('dateOfBirth')}
          helpText={getHelpText('dateOfBirth')}
          placeholder="DD/MM/YYYY"
        />

        <FormField
          id="postcode"
          label="Postcode"
          optional
          value={personal.postcode}
          onChange={(v) => {
            dispatch({ type: 'UPDATE_FIELD', step: 'personal', field: 'postcode', value: v })
            postcodeTracker.handlers.onChange(v)
          }}
          onFocus={() => { postcodeTracker.handlers.onFocus() }}
          onBlur={() => { postcodeTracker.handlers.onBlur() }}
          onKeyDown={(e) => postcodeTracker.handlers.onKeyDown(e)}
          highlighted={isHighlighted('postcode')}
          helpText={getHelpText('postcode')}
          placeholder="Enter your postcode"
        />
      </div>

      <div className="flex justify-end pt-2">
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

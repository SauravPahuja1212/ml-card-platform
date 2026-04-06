// Re-export from SDK
import type { DecisionResponse } from 'ai-sdk'
export type { DecisionResponse }

export type MarketId = 'US' | 'IN' | 'UK'

export interface MarketConfig {
  id: MarketId
  label: string
  currency: string
  currencySymbol: string
  identityFieldLabel: string
  identityFieldPlaceholder: string
  tenantId: string
}

export interface PersonalDetails {
  firstName: string
  lastName: string
  email: string
  phone: string
  dateOfBirth: string
  postcode: string
}

export interface EmploymentDetails {
  employerName: string
  annualIncome: string
  employmentType: string
  yearsAtEmployer: string
  rewardPreference: string
}

export interface IdentityDetails {
  identityNumber: string
  addressLine1: string
  city: string
  residencyStatus: string
}

export interface FormData {
  personal: PersonalDetails
  employment: EmploymentDetails
  identity: IdentityDetails
}

export interface FieldMetrics {
  time_spent: number
  keystrokes: number
  backspaces: number
  focus_count: number
  errors?: number
}

export interface FieldTrackingState {
  metrics: FieldMetrics
  focusStartTime: number | null
}

export type FieldMetricsMap = Record<string, FieldTrackingState>

export type ActionType = 'SHOW_TOOLTIP' | 'MARK_OPTIONAL' | 'COLLAPSE_SECTION' | 'SHOW_NUDGE' | 'NO_ACTION'

export interface UIAdaptation {
  action: ActionType
  triggerFieldId: string | null
  helpText: string | null
  nudgeDismissed: boolean
  rule_id: string | null
  experiment_variant: string | null
  scope: import('ai-sdk').DecisionScope | null
  shownAt: number
}

export type JourneyScreen = 'market-select' | 'journey' | 'confirmation'
export type ScenarioType = 'normal' | 'hesitant' | 'error-prone' | 'near-drop-off' | 'high-intent' | 'premium-user' | 'email-error-loop'

export interface JourneyState {
  screen: JourneyScreen
  currentStep: number
  formData: FormData
  fieldMetrics: FieldMetricsMap
  decision: DecisionResponse | null
  adaptation: UIAdaptation | null
  hintCooldownUntil: number
  activeScenario: ScenarioType | null
  confirmationRef: string | null
}

export type JourneyAction =
  | { type: 'START_JOURNEY' }
  | { type: 'NEXT_STEP' }
  | { type: 'PREV_STEP' }
  | { type: 'UPDATE_FIELD'; step: keyof FormData; field: string; value: string }
  | { type: 'UPDATE_METRICS'; fieldId: string; metrics: Partial<FieldTrackingState> }
  | { type: 'SET_DECISION'; decision: DecisionResponse; triggerFieldId: string; activeField?: string | null }
  | { type: 'CLEAR_DECISION'; triggerFieldId?: string; withCooldown?: boolean }
  | { type: 'DISMISS_NUDGE' }
  | { type: 'SUBMIT' }
  | { type: 'RESET' }
  | { type: 'SET_SCENARIO'; scenario: ScenarioType | null }

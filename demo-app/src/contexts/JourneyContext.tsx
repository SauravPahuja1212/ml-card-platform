import React, { createContext, useContext, useReducer } from 'react'
import type {
  JourneyState,
  JourneyAction,
  UIAdaptation,
  ActionType,
  FormData,
} from '../types'
import type { DecisionResponse } from 'ai-sdk'

export const INITIAL_JOURNEY_STATE: JourneyState = {
  screen: 'market-select',
  currentStep: 1,
  formData: {
    personal: { firstName: '', lastName: '', email: '', phone: '', dateOfBirth: '', postcode: '' },
    employment: { employerName: '', annualIncome: '', employmentType: '', yearsAtEmployer: '', rewardPreference: '' },
    identity: { identityNumber: '', addressLine1: '', city: '', residencyStatus: '' },
  },
  fieldMetrics: {},
  decision: null,
  adaptation: null,
  hintCooldownUntil: 0,
  activeScenario: null,
  confirmationRef: null,
}

function mapActionType(raw: string): ActionType {
  switch (raw) {
    case 'SHOW_TOOLTIP':
    case 'show_help':
    case 'SHOW_HELP':
      return 'SHOW_TOOLTIP'
    case 'SIMPLIFY_FORM':
    case 'intervene':
      return 'MARK_OPTIONAL'
    case 'show_nudge':
    case 'SHOW_NUDGE':
      return 'SHOW_NUDGE'
    case 'mark_optional':
    case 'MARK_OPTIONAL':
      return 'MARK_OPTIONAL'
    case 'collapse_section':
    case 'COLLAPSE_SECTION':
      return 'COLLAPSE_SECTION'
    case 'continue':
    case 'NO_ACTION':
      return 'NO_ACTION'
    default:
      return 'NO_ACTION'
  }
}

function deriveAdaptation(
  decision: DecisionResponse,
  triggerFieldId: string
): UIAdaptation {
  const action = mapActionType(decision.action)
  return {
    action,
    triggerFieldId,
    helpText: action === 'SHOW_TOOLTIP' ? decision.message : null,
    nudgeDismissed: false,
    rule_id: decision.rule_id ?? null,
    experiment_variant: decision.experiment_variant ?? null,
    scope: decision.scope ?? null,
    shownAt: Date.now(),
  }
}

export function journeyReducer(state: JourneyState, action: JourneyAction): JourneyState {
  switch (action.type) {
    case 'START_JOURNEY':
      return { ...state, screen: 'journey' }

    case 'NEXT_STEP':
      return {
        ...state,
        currentStep: Math.min(state.currentStep + 1, 4),
        screen: 'journey',
      }

    case 'PREV_STEP':
      return {
        ...state,
        currentStep: Math.max(state.currentStep - 1, 1),
      }

    case 'UPDATE_FIELD': {
      const step = action.step as keyof FormData
      return {
        ...state,
        formData: {
          ...state.formData,
          [step]: {
            ...(state.formData[step] as unknown as Record<string, string>),
            [action.field]: action.value,
          },
        },
      }
    }

    case 'UPDATE_METRICS':
      return {
        ...state,
        fieldMetrics: {
          ...state.fieldMetrics,
          [action.fieldId]: {
            ...state.fieldMetrics[action.fieldId],
            ...action.metrics,
          },
        },
      }

    case 'SET_DECISION':
      if (Date.now() < state.hintCooldownUntil) return state
      if (action.decision.scope?.type === 'FIELD' && action.decision.scope.field !== action.triggerFieldId) {
        return state
      }
      if (
        action.activeField &&
        action.decision.scope?.type === 'FIELD' &&
        action.decision.scope.field !== action.activeField
      ) {
        return state
      }
      return {
        ...state,
        decision: action.decision,
        adaptation: deriveAdaptation(action.decision, action.triggerFieldId),
      }

    case 'CLEAR_DECISION':
      if (
        action.triggerFieldId &&
        state.adaptation?.triggerFieldId &&
        state.adaptation.triggerFieldId !== action.triggerFieldId
      ) {
        return state
      }
      // Cooldown should apply only after a visible intervention, not after NO_ACTION responses.
      const hasVisibleIntervention =
        Boolean(state.adaptation && state.adaptation.action !== 'NO_ACTION')
      const shouldCooldown = Boolean(action.withCooldown && hasVisibleIntervention)
      return {
        ...state,
        decision: null,
        adaptation: null,
        hintCooldownUntil: shouldCooldown ? Date.now() + 2500 : state.hintCooldownUntil,
      }

    case 'DISMISS_NUDGE':
      if (!state.adaptation) return state
      return {
        ...state,
        adaptation: { ...state.adaptation, nudgeDismissed: true },
      }

    case 'SUBMIT':
      return {
        ...state,
        screen: 'confirmation',
        confirmationRef: 'APP-' + Math.random().toString(16).slice(2, 10).toUpperCase(),
      }

    case 'RESET':
      return { ...INITIAL_JOURNEY_STATE }

    case 'SET_SCENARIO':
      return {
        ...state,
        activeScenario: action.scenario,
        currentStep: 1,
        screen: 'journey',
      }

    default:
      return state
  }
}

interface JourneyContextValue extends JourneyState {
  dispatch: React.Dispatch<JourneyAction>
}

const JourneyContext = createContext<JourneyContextValue | null>(null)

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(journeyReducer, INITIAL_JOURNEY_STATE)

  return (
    <JourneyContext.Provider value={{ ...state, dispatch }}>
      {children}
    </JourneyContext.Provider>
  )
}

export function useJourneyContext(): JourneyContextValue {
  const ctx = useContext(JourneyContext)
  if (!ctx) {
    throw new Error('useJourneyContext must be used within a JourneyProvider')
  }
  return ctx
}

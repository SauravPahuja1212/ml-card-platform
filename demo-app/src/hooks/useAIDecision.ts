/**
 * Demo app adapter for the SDK's useAIDecision hook.
 *
 * Wraps the SDK hook and dispatches the result to JourneyContext so the
 * rest of the app can react to AI decisions via the existing reducer.
 *
 * Components should use useAIField() directly for per-field integration.
 * This hook is kept for backward compatibility with useScenarioSimulator.
 */
import { useCallback } from 'react'
import type { FieldMetrics } from '../types'
import { useAIDecision as useSDKAIDecision } from 'ai-sdk'
import { useJourneyContext } from '../contexts/JourneyContext'

export function useAIDecision() {
  const { getDecision } = useSDKAIDecision()
  const { dispatch } = useJourneyContext()

  const requestDecision = useCallback(async (fieldId: string, metrics: FieldMetrics) => {
    const decision = await getDecision(fieldId, metrics)
    if (decision) {
      dispatch({
        type: 'SET_DECISION',
        decision,
        triggerFieldId: fieldId,
        activeField: decision.scope?.type === 'FIELD' ? decision.scope.field : fieldId,
      })
    }
  }, [getDecision, dispatch])

  return { requestDecision }
}

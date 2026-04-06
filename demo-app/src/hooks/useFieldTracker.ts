/**
 * Demo app field tracker — wraps the SDK's useAIField hook.
 *
 * Provides the same API as before (getMetrics, incrementErrors, handlers)
 * while delegating all AI logic to the SDK. Also dispatches decisions to
 * JourneyContext and reports the active field to ActiveFieldContext.
 */
import { useRef, useCallback } from 'react'
import type { FieldMetrics } from '../types'
import { useAIField } from 'ai-sdk'
import { useJourneyContext } from '../contexts/JourneyContext'
import { useActiveField } from '../contexts/ActiveFieldContext'

export function useFieldTracker(fieldId: string) {
  const { dispatch } = useJourneyContext()
  const { setActiveField } = useActiveField()

  // Local metrics ref — kept for getMetrics() and incrementErrors()
  const metricsRef = useRef<FieldMetrics>({
    time_spent: 0,
    keystrokes: 0,
    backspaces: 0,
    focus_count: 0,
    errors: 0,
  })
  const focusStartRef = useRef<number | null>(null)

  // SDK hook — handles API calls, debouncing, scope validation
  const { handlers: sdkHandlers } = useAIField(fieldId, {
    onDecision: (decision) => {
      dispatch({ type: 'SET_DECISION', decision, triggerFieldId: fieldId, activeField: fieldId })
    },
    onClear: () => {
      dispatch({ type: 'CLEAR_DECISION', triggerFieldId: fieldId })
    },
  })

  const getMetrics = useCallback((): FieldMetrics => ({ ...metricsRef.current }), [])

  const syncMetricsToJourney = useCallback(() => {
    dispatch({
      type: 'UPDATE_METRICS',
      fieldId,
      metrics: {
        metrics: { ...metricsRef.current },
      },
    })
  }, [dispatch, fieldId])

  const incrementErrors = useCallback(() => {
    metricsRef.current = {
      ...metricsRef.current,
      errors: (metricsRef.current.errors ?? 0) + 1,
    }
    syncMetricsToJourney()
  }, [syncMetricsToJourney])

  const onFocus = useCallback(() => {
    focusStartRef.current = Date.now()
    metricsRef.current = { ...metricsRef.current, focus_count: metricsRef.current.focus_count + 1 }
    syncMetricsToJourney()
    setActiveField(fieldId)
    dispatch({ type: 'CLEAR_DECISION' })
    sdkHandlers.onFocus()
  }, [fieldId, setActiveField, dispatch, sdkHandlers, syncMetricsToJourney])

  const onBlur = useCallback(() => {
    if (focusStartRef.current !== null) {
      metricsRef.current = {
        ...metricsRef.current,
        time_spent: metricsRef.current.time_spent + (Date.now() - focusStartRef.current),
      }
      focusStartRef.current = null
      syncMetricsToJourney()
    }
    setActiveField(null)
    dispatch({ type: 'CLEAR_DECISION', triggerFieldId: fieldId, withCooldown: true })
    sdkHandlers.onBlur()
  }, [setActiveField, dispatch, fieldId, sdkHandlers, syncMetricsToJourney])

  const onChange = useCallback((value: string) => {
    metricsRef.current = { ...metricsRef.current, keystrokes: metricsRef.current.keystrokes + 1 }
    syncMetricsToJourney()
    dispatch({ type: 'CLEAR_DECISION', triggerFieldId: fieldId })
    sdkHandlers.onChange(value)
  }, [dispatch, fieldId, sdkHandlers, syncMetricsToJourney])

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Backspace') {
      metricsRef.current = { ...metricsRef.current, backspaces: metricsRef.current.backspaces + 1 }
      syncMetricsToJourney()
    }
    sdkHandlers.onKeyDown(e)
  }, [sdkHandlers, syncMetricsToJourney])

  return {
    getMetrics,
    incrementErrors,
    requestDecision: sdkHandlers.requestDecision,
    clearDecision: sdkHandlers.clearDecision,
    handlers: { onFocus, onBlur, onChange, onKeyDown },
  }
}

import { useMemo, useCallback } from 'react'
import { SidecarClient, useAISession } from 'ai-sdk'
import { useAppContext } from '../contexts/AppContext'

type OutcomeType = 'completion' | 'drop_off'

export function useJourneyAnalytics() {
  const { sessionId, tenantId, journey } = useAISession()
  const { aiEnabled } = useAppContext()

  const client = useMemo(() => {
    const baseUrl = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000'
    const apiKey = import.meta.env.VITE_GATEWAY_API_KEY ?? ''
    return new SidecarClient({ baseUrl, tenantId, apiKey })
  }, [tenantId])

  const trackOutcome = useCallback(async (outcome: OutcomeType, payload?: Record<string, unknown>) => {
    const completed = outcome === 'completion'
    const timeToComplete =
      typeof payload?.time_to_complete === 'number'
        ? payload.time_to_complete
        : (typeof payload?.timeToComplete === 'number' ? payload.timeToComplete : undefined)
    await client.trackEvent({
      journey,
      sessionId,
      eventType: outcome,
      payload: {
        timestamp: new Date().toISOString(),
        field: null,
        features: {
          time_spent: 0,
          keystrokes: 0,
          backspaces: 0,
          focus_count: 0,
          errors: 0,
        },
        action_shown: typeof payload?.action_shown === 'string' ? payload.action_shown : null,
        action_dismissed: Boolean(payload?.action_dismissed ?? false),
        action_accepted: Boolean(payload?.action_accepted ?? false),
        completed,
        ...(typeof timeToComplete === 'number' ? { time_to_complete: timeToComplete } : {}),
        ai_enabled: aiEnabled,
        ...(payload || {}),
      },
    })
  }, [client, journey, sessionId, aiEnabled])

  return { trackOutcome }
}

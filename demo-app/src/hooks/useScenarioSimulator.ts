import { useRef, useCallback } from 'react'
import type { ScenarioType } from '../types'
import { useJourneyContext } from '../contexts/JourneyContext'
import { useAIDecision } from './useAIDecision'
import { useJourneyAnalytics } from './useJourneyAnalytics'

export function useScenarioSimulator() {
  const { dispatch } = useJourneyContext()
  const { requestDecision } = useAIDecision()
  const { trackOutcome } = useJourneyAnalytics()
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const addTimeout = (fn: () => void, delay: number) => {
    const id = setTimeout(fn, delay)
    timeoutsRef.current.push(id)
    return id
  }

  const stopScenario = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout)
    timeoutsRef.current = []
  }, [])

  const runScenario = useCallback((scenario: ScenarioType) => {
    stopScenario()
    dispatch({ type: 'SET_SCENARIO', scenario })

    switch (scenario) {
      // ── Scenario 1: Normal User ─────────────────────────────────────────────
      // Steady typing, low errors → NO_ACTION / continue
      case 'normal':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 3000,
            keystrokes: 8,
            backspaces: 1,
            focus_count: 1,
          })
        }, 500)
        addTimeout(() => {
          void trackOutcome('completion', { approval_proxy: 0.72, activation: 0.62, scenario })
        }, 1700)
        break

      // ── Scenario 2: Hesitant User ───────────────────────────────────────────
      // Long dwell, few keystrokes → SHOW_HELP (income-hesitant)
      case 'hesitant':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 12000,
            keystrokes: 3,
            backspaces: 0,
            focus_count: 2,
          })
        }, 1000)
        addTimeout(() => {
          void trackOutcome('drop_off', { approval_proxy: 0.38, activation: 0.25, scenario })
        }, 2400)
        break

      // ── Scenario 3: Error-Prone User ────────────────────────────────────────
      // High backspace ratio → SIMPLIFY_FORM (error-prone-employment)
      case 'error-prone':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 8000,
            keystrokes: 15,
            backspaces: 10,
            focus_count: 3,
          })
        }, 800)
        addTimeout(() => {
          void trackOutcome('drop_off', { approval_proxy: 0.32, activation: 0.19, scenario })
        }, 2100)
        break

      // ── Scenario 4: Near Drop-Off ───────────────────────────────────────────
      // Inactivity on income field → SHOW_HELP (near-drop-off-income)
      case 'near-drop-off':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 5100,
            keystrokes: 0,
            backspaces: 0,
            focus_count: 1,
          })
        }, 5100)
        addTimeout(() => {
          void trackOutcome('drop_off', { approval_proxy: 0.21, activation: 0.1, scenario })
        }, 6800)
        break

      // ── Scenario 5: High-Intent User ────────────────────────────────────────
      // Fast typing, no errors → fast-track message (high-intent-fast-track)
      case 'high-intent':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 1200,
            keystrokes: 10,
            backspaces: 0,
            focus_count: 1,
          })
        }, 400)
        addTimeout(() => {
          void trackOutcome('completion', { approval_proxy: 0.84, activation: 0.78, scenario })
        }, 1400)
        break

      // ── Scenario 6: Premium User ────────────────────────────────────────────
      // Confident typing, high income signal → premium card suggestion
      case 'premium-user':
        addTimeout(() => {
          void requestDecision('annualIncome', {
            time_spent: 1800,
            keystrokes: 8,
            backspaces: 0,
            focus_count: 1,
          })
        }, 600)
        addTimeout(() => {
          void trackOutcome('completion', { approval_proxy: 0.81, activation: 0.7, scenario })
        }, 1700)
        break

      // ── Scenario 7: Email Error Loop ────────────────────────────────────────
      // Multiple invalid email attempts → SHOW_HELP on email field
      case 'email-error-loop':
        addTimeout(() => {
          void requestDecision('email', {
            time_spent: 4000,
            keystrokes: 12,
            backspaces: 8,
            focus_count: 2,
            errors: 3,
          })
        }, 700)
        addTimeout(() => {
          void trackOutcome('drop_off', { approval_proxy: 0.34, activation: 0.22, scenario })
        }, 2000)
        break
    }
  }, [dispatch, requestDecision, stopScenario, trackOutcome])

  return { runScenario, stopScenario }
}

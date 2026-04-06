import { useRef, useCallback } from 'react'
import type { ScenarioType } from '../types'
import { useJourneyContext } from '../contexts/JourneyContext'
import { useAIDecision } from './useAIDecision'

export function useScenarioSimulator() {
  const { dispatch } = useJourneyContext()
  const { requestDecision } = useAIDecision()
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
          requestDecision('annualIncome', {
            time_spent: 3000,
            keystrokes: 8,
            backspaces: 1,
            focus_count: 1,
          })
        }, 500)
        break

      // ── Scenario 2: Hesitant User ───────────────────────────────────────────
      // Long dwell, few keystrokes → SHOW_HELP (income-hesitant)
      case 'hesitant':
        addTimeout(() => {
          requestDecision('annualIncome', {
            time_spent: 12000,
            keystrokes: 3,
            backspaces: 0,
            focus_count: 2,
          })
        }, 1000)
        break

      // ── Scenario 3: Error-Prone User ────────────────────────────────────────
      // High backspace ratio → SIMPLIFY_FORM (error-prone-employment)
      case 'error-prone':
        addTimeout(() => {
          requestDecision('annualIncome', {
            time_spent: 8000,
            keystrokes: 15,
            backspaces: 10,
            focus_count: 3,
          })
        }, 800)
        break

      // ── Scenario 4: Near Drop-Off ───────────────────────────────────────────
      // Inactivity on income field → SHOW_HELP (near-drop-off-income)
      case 'near-drop-off':
        addTimeout(() => {
          requestDecision('annualIncome', {
            time_spent: 5100,
            keystrokes: 0,
            backspaces: 0,
            focus_count: 1,
          })
        }, 5100)
        break

      // ── Scenario 5: High-Intent User ────────────────────────────────────────
      // Fast typing, no errors → fast-track message (high-intent-fast-track)
      case 'high-intent':
        addTimeout(() => {
          requestDecision('annualIncome', {
            time_spent: 1200,
            keystrokes: 10,
            backspaces: 0,
            focus_count: 1,
          })
        }, 400)
        break

      // ── Scenario 6: Premium User ────────────────────────────────────────────
      // Confident typing, high income signal → premium card suggestion
      case 'premium-user':
        addTimeout(() => {
          requestDecision('annualIncome', {
            time_spent: 1800,
            keystrokes: 8,
            backspaces: 0,
            focus_count: 1,
          })
        }, 600)
        break

      // ── Scenario 7: Email Error Loop ────────────────────────────────────────
      // Multiple invalid email attempts → SHOW_HELP on email field
      case 'email-error-loop':
        addTimeout(() => {
          requestDecision('email', {
            time_spent: 4000,
            keystrokes: 12,
            backspaces: 8,
            focus_count: 2,
            errors: 3,
          })
        }, 700)
        break
    }
  }, [dispatch, requestDecision, stopScenario])

  return { runScenario, stopScenario }
}

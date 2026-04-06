import React, { createContext, useContext, useMemo } from 'react'
import { useAIJourneyAdapter } from 'ai-sdk'
import type { JourneyAdapterConfig } from 'ai-sdk'
import { useAppContext } from './AppContext'
import { useJourneyContext } from './JourneyContext'
import aiConfig from '../../config/ai-config.json'

interface AppAIConfig {
  features?: JourneyAdapterConfig['features']
  requests?: JourneyAdapterConfig['requests']
  thresholds?: JourneyAdapterConfig['thresholds']
  cooldowns?: JourneyAdapterConfig['cooldowns']
  marketOverrides?: Record<string, Partial<JourneyAdapterConfig>>
}

interface AIJourneyAdapterContextValue {
  enabled: boolean
  cardFitEnabled: boolean
  abandonmentEnabled: boolean
  qualityGuidanceEnabled: boolean
  cardFitDecision: import('ai-sdk').DecisionResponse | null
  cardRecommendations: Array<{ cardId: string; name: string; score: number; reasons: string[] }>
  inFormDecision: import('ai-sdk').DecisionResponse | null
  dismissInFormDecision: () => void
}

const AIJourneyAdapterContext = createContext<AIJourneyAdapterContextValue | null>(null)

function mergeConfig(base: JourneyAdapterConfig, override?: Partial<JourneyAdapterConfig>): JourneyAdapterConfig {
  if (!override) return base
  return {
    ...base,
    ...override,
    features: {
      ...(base.features || {}),
      ...(override.features || {}),
    },
    requests: {
      ...(base.requests || {}),
      ...(override.requests || {}),
    },
    thresholds: {
      ...(base.thresholds || {}),
      ...(override.thresholds || {}),
    },
    cooldowns: {
      ...(base.cooldowns || {}),
      ...(override.cooldowns || {}),
    },
  }
}

export function AIJourneyAdapterProvider({ children }: { children: React.ReactNode }) {
  const { market } = useAppContext()
  const { screen, currentStep, fieldMetrics, formData } = useJourneyContext()

  const rawConfig = aiConfig as AppAIConfig
  const baseConfig: JourneyAdapterConfig = {
    enabled: true,
    features: rawConfig.features || {},
    requests: rawConfig.requests || {},
    thresholds: rawConfig.thresholds || {},
    cooldowns: rawConfig.cooldowns || {},
  }
  const resolvedConfig = useMemo(() => {
    const marketKey = market?.id || ''
    const marketOverride = rawConfig.marketOverrides?.[marketKey]
    return mergeConfig(baseConfig, marketOverride)
  }, [market?.id, rawConfig.marketOverrides])

  const adapter = useAIJourneyAdapter({
    screen,
    currentStep,
    marketId: market?.id || null,
    fieldMetrics,
    config: resolvedConfig,
    runtime: {
      stage: screen === 'market-select' ? 'pre_form' : 'in_form',
      locationKey:
        screen === 'market-select'
          ? 'market-select'
          : screen === 'journey'
            ? 'journey'
            : 'confirmation',
      extraContext: {
        reward_preference: formData.employment.rewardPreference || undefined,
        employment_type: formData.employment.employmentType || undefined,
        residency_status: formData.identity.residencyStatus || undefined,
      },
    },
  })

  const value = useMemo<AIJourneyAdapterContextValue>(() => ({
    enabled: adapter.enabled,
    cardFitEnabled: adapter.cardFitEnabled,
    abandonmentEnabled: adapter.abandonmentEnabled,
    qualityGuidanceEnabled: adapter.qualityGuidanceEnabled,
    cardFitDecision: adapter.state.cardFitDecision,
    cardRecommendations: adapter.state.cardRecommendations,
    inFormDecision: adapter.state.inFormDecision,
    dismissInFormDecision: adapter.dismissInFormDecision,
  }), [adapter])

  return (
    <AIJourneyAdapterContext.Provider value={value}>
      {children}
    </AIJourneyAdapterContext.Provider>
  )
}

export function useAIJourneyAdapterContext(): AIJourneyAdapterContextValue {
  const ctx = useContext(AIJourneyAdapterContext)
  if (!ctx) {
    throw new Error('useAIJourneyAdapterContext must be used within AIJourneyAdapterProvider')
  }
  return ctx
}

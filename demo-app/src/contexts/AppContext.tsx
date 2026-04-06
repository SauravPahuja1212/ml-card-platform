import React, { createContext, useContext, useState } from 'react'
import type { MarketConfig } from '../types'
import { generateSessionId } from '../utils/session'
import { AIProvider } from 'ai-sdk'
import type { AISessionConfig } from 'ai-sdk'
import aiConfig from '../../config/ai-config.json'

interface AppState {
  market: MarketConfig | null
  sessionId: string
  demoMode: boolean
  aiEnabled: boolean
}

interface AppAIConfig {
  tenantId: string
  journey: string
  features?: unknown
  thresholds?: unknown
  cooldowns?: unknown
  marketOverrides?: unknown
}

interface AppContextValue extends AppState {
  selectMarket: (market: MarketConfig) => void
  toggleDemoMode: () => void
  toggleAI: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>({
    market: null,
    sessionId: generateSessionId(),
    demoMode: true,
    aiEnabled: true,
  })

  function selectMarket(market: MarketConfig) {
    setState(prev => ({
      ...prev,
      market,
      sessionId: generateSessionId(),
    }))
  }

  function toggleDemoMode() {
    setState(prev => ({ ...prev, demoMode: !prev.demoMode }))
  }

  function toggleAI() {
    setState(prev => ({ ...prev, aiEnabled: !prev.aiEnabled }))
  }

  // Build AI session config from the selected market (or defaults)
  const platformConfig = aiConfig as AppAIConfig
  const sdkConfig: AISessionConfig = {
    baseUrl: import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000',
    tenantId: state.market?.tenantId ?? platformConfig.tenantId,
    apiKey: import.meta.env.VITE_GATEWAY_API_KEY ?? '',
    journey: platformConfig.journey,
    enabled: state.aiEnabled,
    debounceMs: 250,
    cacheTtlMs: 3000,
  }

  return (
    <AppContext.Provider value={{ ...state, selectMarket, toggleDemoMode, toggleAI }}>
      {/* AIProvider makes useAISession / useAIField / useAIDecision available to all children */}
      <AIProvider config={sdkConfig} sessionId={state.sessionId}>
        {children}
      </AIProvider>
    </AppContext.Provider>
  )
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider')
  }
  return ctx
}

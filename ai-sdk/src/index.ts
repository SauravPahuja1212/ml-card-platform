import { SidecarClient } from './client';
import { SidecarConfig } from './types';

export { SidecarClient } from './client';
export * from './types';
export { AIProvider, useAISession, useAIField, useAIDecision, isScopeSafe } from './hooks';
export type { AISessionConfig, AIFieldState, AIFieldHandlers } from './hooks';
export { useAIJourneyAdapter } from './journeyAdapter';
export type {
  JourneyAdapterConfig,
  AdapterFeatureToggle,
  AdapterRequestConfig,
  AdapterRuntimeContext,
  CardFitRecommendation,
  JourneyAdapterState,
} from './journeyAdapter';

/**
 * Factory function to create a configured SidecarClient instance.
 * Requirements: 7.1, 7.2, 7.3
 */
export function createClient(config: SidecarConfig): SidecarClient {
  return new SidecarClient(config);
}

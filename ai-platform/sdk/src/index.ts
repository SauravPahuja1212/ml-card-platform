import { SidecarClient } from './client';
import { SidecarConfig } from './types';

export { SidecarClient } from './client';
export * from './types';

/**
 * Factory function to create a configured SidecarClient instance.
 * Requirements: 7.1, 7.2, 7.3
 */
export function createClient(config: SidecarConfig): SidecarClient {
  return new SidecarClient(config);
}

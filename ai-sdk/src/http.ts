import { SidecarError } from './types';

/**
 * Thin fetch wrapper that parses JSON responses and throws SidecarError on non-2xx.
 * Uses native fetch (Node 18+ / browsers). Network errors are re-thrown as-is.
 * Requirements: 7.4
 */
export async function fetchJson<T>(url: string, options: RequestInit): Promise<T> {
  const response = await fetch(url, options);

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = await response.text().catch(() => null);
    }
    throw new SidecarError(response.status, body);
  }

  return response.json() as Promise<T>;
}

import type { MarketConfig, MarketId } from '../types'

export const MARKET_CONFIGS: Record<MarketId, MarketConfig> = {
  US: {
    id: 'US',
    label: 'United States',
    currency: 'USD',
    currencySymbol: '$',
    identityFieldLabel: 'Social Security Number (SSN)',
    identityFieldPlaceholder: 'XXX-XX-XXXX',
    tenantId: 'tenant-us',
  },
  IN: {
    id: 'IN',
    label: 'India',
    currency: 'INR',
    currencySymbol: '₹',
    identityFieldLabel: 'PAN Number',
    identityFieldPlaceholder: 'ABCDE1234F',
    tenantId: 'tenant-in',
  },
  UK: {
    id: 'UK',
    label: 'United Kingdom',
    currency: 'GBP',
    currencySymbol: '£',
    identityFieldLabel: 'National Insurance Number (NI Number)',
    identityFieldPlaceholder: 'AB 12 34 56 C',
    tenantId: 'tenant-uk',
  },
}

export function getMarketConfig(id: MarketId): MarketConfig {
  return MARKET_CONFIGS[id]
}

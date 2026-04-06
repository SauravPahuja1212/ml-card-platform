'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 12.2

/**
 * Factory that creates a tooltip service instance.
 *
 * @param {object} opts
 * @param {object} [opts.config]          - Loaded tooltip config object
 * @param {Function} [opts.genAiProvider] - Optional: (key, market, level) => string
 */
function createTooltipService({ config, genAiProvider } = {}) {
  let _config = config || { tooltips: {} }

  return {
    /**
     * Resolves tooltipKey → message string.
     * Resolution order: genAiProvider → market+level → market+default → global default → ""
     */
    resolve(tooltipKey, market, level = 'mild', decisionScope = null, locale = 'en') {
      if (genAiProvider) return genAiProvider(tooltipKey, market, level)

      const entry = _config.tooltips?.[tooltipKey]
      if (!entry) {
        console.warn(JSON.stringify({ level: 'warn', event: 'tooltip_key_not_found', tooltipKey }))
        return ''
      }

      // Field-safe validation: never return a field-specific tooltip for a mismatched field.
      if (entry.field && decisionScope?.type === 'FIELD' && decisionScope.field !== entry.field) {
        return ''
      }

      const localized = entry.locales?.[locale]
      if (localized) {
        return localized[level] || localized['mild'] || ''
      }

      // Try market-specific entry, then fall back to 'default'
      const marketEntry = entry[market] || entry['default'] || {}
      return marketEntry[level] || marketEntry['mild'] || ''
    },

    reload(newConfig) {
      _config = newConfig
    },
  }
}

module.exports = { createTooltipService }

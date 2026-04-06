'use strict'

const { describe, test, expect } = require('@jest/globals')
const { createTooltipService } = require('../../src/services/tooltipService')

const TOOLTIP_CONFIG = {
  version: '1.0.0',
  tooltips: {
    'income-stalled': {
      default: { mild: 'Default mild', moderate: 'Default moderate', high: 'Default high' },
      US: { mild: 'US mild', moderate: 'US moderate', high: 'US high' },
      UK: { mild: 'UK mild', moderate: 'UK moderate', high: 'UK high' },
    },
    'generic-help': {
      default: { mild: 'Generic mild', moderate: 'Generic moderate', high: 'Generic high' },
    },
  },
}

describe('createTooltipService', () => {
  test('resolves market-specific message', () => {
    const svc = createTooltipService({ config: TOOLTIP_CONFIG })
    expect(svc.resolve('income-stalled', 'US', 'mild')).toBe('US mild')
    expect(svc.resolve('income-stalled', 'UK', 'high')).toBe('UK high')
  })

  test('falls back to default market when market not found', () => {
    const svc = createTooltipService({ config: TOOLTIP_CONFIG })
    expect(svc.resolve('income-stalled', 'IN', 'mild')).toBe('Default mild')
  })

  test('falls back to mild level when requested level not found', () => {
    const config = {
      tooltips: {
        'test-key': { default: { mild: 'only mild' } },
      },
    }
    const svc = createTooltipService({ config })
    expect(svc.resolve('test-key', 'default', 'high')).toBe('only mild')
  })

  test('returns empty string and logs warning when tooltipKey not found', () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const svc = createTooltipService({ config: TOOLTIP_CONFIG })
    const result = svc.resolve('nonexistent-key', 'US', 'mild')
    expect(result).toBe('')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  test('reload picks up new config', () => {
    const svc = createTooltipService({ config: TOOLTIP_CONFIG })
    const newConfig = {
      tooltips: {
        'income-stalled': {
          default: { mild: 'New mild message' },
        },
      },
    }
    svc.reload(newConfig)
    expect(svc.resolve('income-stalled', 'US', 'mild')).toBe('New mild message')
  })

  test('genAiProvider is called when provided', () => {
    const genAiProvider = jest.fn().mockReturnValue('AI generated message')
    const svc = createTooltipService({ config: TOOLTIP_CONFIG, genAiProvider })
    const result = svc.resolve('income-stalled', 'US', 'mild')
    expect(result).toBe('AI generated message')
    expect(genAiProvider).toHaveBeenCalledWith('income-stalled', 'US', 'mild')
  })

  test('default level is mild when not specified', () => {
    const svc = createTooltipService({ config: TOOLTIP_CONFIG })
    expect(svc.resolve('income-stalled', 'US')).toBe('US mild')
  })
})

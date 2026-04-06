import { MARKET_CONFIGS } from '../../config/markets'
import { useAppContext } from '../../contexts/AppContext'
import { useJourneyContext } from '../../contexts/JourneyContext'
import type { MarketConfig } from '../../types'

const MARKET_FLAGS: Record<string, string> = {
  US: '🇺🇸',
  IN: '🇮🇳',
  UK: '🇬🇧',
}

export function MarketSelectScreen() {
  const { selectMarket } = useAppContext()
  const { dispatch } = useJourneyContext()

  function handleMarketSelect(config: MarketConfig) {
    selectMarket(config)
    dispatch({ type: 'START_JOURNEY' })
  }

  const markets = Object.values(MARKET_CONFIGS)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col">
      {/* Header */}
      <header className="px-6 py-8 text-center">
        <div className="inline-flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-full bg-blue-400 flex items-center justify-center">
            <span className="text-white font-bold text-sm">A</span>
          </div>
          <span className="text-white font-semibold text-xl tracking-wide">AmexDemo</span>
        </div>
        <h1 className="text-3xl font-bold text-white mt-4 mb-2">
          Credit Card Application
        </h1>
        <p className="text-blue-300 text-sm font-medium tracking-widest uppercase">
          AI Decisioning Platform
        </p>
      </header>

      {/* Market selection */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-12">
        <div className="w-full max-w-3xl">
          <p className="text-center text-slate-300 mb-8 text-base">
            Select your market to begin your application
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {markets.map((config) => (
              <button
                key={config.id}
                onClick={() => handleMarketSelect(config)}
                className="group bg-white rounded-2xl p-6 text-left shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-slate-900"
              >
                <div className="text-4xl mb-4">{MARKET_FLAGS[config.id]}</div>
                <h2 className="text-slate-800 font-semibold text-lg mb-1 group-hover:text-blue-700 transition-colors">
                  {config.label}
                </h2>
                <p className="text-slate-500 text-sm">
                  {config.currency} &middot; {config.currencySymbol}
                </p>
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center pb-6 text-slate-500 text-xs">
        Powered by AI Decisioning Platform &mdash; Demo Environment
      </footer>
    </div>
  )
}

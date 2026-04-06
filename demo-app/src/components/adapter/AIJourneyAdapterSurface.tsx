import { useJourneyContext } from '../../contexts/JourneyContext'
import { useAIJourneyAdapterContext } from '../../contexts/AIJourneyAdapterContext'

function scorePct(score: number): string {
  return `${Math.round(score * 100)}%`
}

export function AIJourneyAdapterSurface() {
  const { screen } = useJourneyContext()
  const {
    enabled,
    cardFitEnabled,
    cardFitDecision,
    cardRecommendations,
    inFormDecision,
    dismissInFormDecision,
  } = useAIJourneyAdapterContext()

  if (!enabled) return null

  const showCardFit = cardFitEnabled && screen === 'journey' && cardRecommendations.length > 0
  const personalizationLevel = String(cardFitDecision?.metadata?.personalization_level || 'segment')
  const evidenceSignals = Array.isArray(cardFitDecision?.metadata?.evidence_signals)
    ? (cardFitDecision?.metadata?.evidence_signals as string[])
    : []
  const cardFitMessage = cardFitDecision?.message || 'Compare these card options to find your best fit.'
  const personalizationBadge = personalizationLevel === 'personalized'
    ? 'Preference matched'
    : personalizationLevel === 'generic'
      ? 'Market options'
      : 'Segment match'

  return (
    <div className="flex flex-col gap-3">
      {showCardFit && (
        <section
          data-testid="card-fit-panel"
          className="rounded-xl border border-indigo-200 bg-white p-4 shadow-sm"
        >
          <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-2">
            Recommended Amex Cards
          </p>
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-sm text-slate-700">{cardFitMessage}</p>
            <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
              {personalizationBadge}
            </span>
          </div>
          {evidenceSignals.length > 0 && (
            <p className="mb-3 text-[11px] text-slate-500">
              Signals used: {evidenceSignals.join(', ')}
            </p>
          )}
          <div className="grid gap-2">
            {cardRecommendations.slice(0, 2).map((card) => (
              <div key={card.cardId} className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{card.name}</p>
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2 py-0.5">
                    {scorePct(card.score)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{card.reasons[0] || 'Strong pre-acquisition fit'}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {inFormDecision?.action === 'SHOW_SAVE_RESUME' && (
        <section data-testid="save-resume-banner" className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-amber-900">{inFormDecision.message || 'Save now and resume later anytime.'}</p>
            <button
              type="button"
              onClick={dismissInFormDecision}
              className="text-xs font-semibold text-amber-700 hover:text-amber-900"
              aria-label="Dismiss save and resume suggestion"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {inFormDecision?.action === 'SHOW_QUALITY_HINT' && (
        <section data-testid="quality-guidance-banner" className="rounded-xl border border-blue-200 bg-blue-50 p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-blue-900">{inFormDecision.message || 'Double-check key details to avoid delays.'}</p>
            <button
              type="button"
              onClick={dismissInFormDecision}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900"
              aria-label="Dismiss quality guidance"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

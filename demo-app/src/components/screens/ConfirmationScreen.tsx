import { useAppContext } from '../../contexts/AppContext'
import { useJourneyContext } from '../../contexts/JourneyContext'

export function ConfirmationScreen() {
  const { market } = useAppContext()
  const { confirmationRef, dispatch } = useJourneyContext()

  function handleRestart() {
    dispatch({ type: 'RESET' })
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
        {/* Success icon */}
        <div className="mx-auto mb-6 w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <svg
            className="w-8 h-8 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h1 className="text-2xl font-bold text-slate-800 mb-2">
          Application Submitted!
        </h1>
        <p className="text-slate-500 text-sm mb-6">
          Your credit card application has been received
          {market ? ` for ${market.label}` : ''}.
        </p>

        {/* Reference number */}
        {confirmationRef && (
          <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 mb-6">
            <p className="text-xs text-green-600 font-medium uppercase tracking-wide mb-1">
              Reference Number
            </p>
            <p className="text-lg font-mono font-bold text-green-800">
              {confirmationRef}
            </p>
          </div>
        )}

        <p className="text-slate-400 text-xs mb-6">
          Please save your reference number. You will receive a decision within 3–5 business days.
        </p>

        <button
          onClick={handleRestart}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2"
        >
          Start New Application
        </button>
      </div>

      <p className="mt-6 text-slate-400 text-xs">
        Powered by AI Decisioning Platform &mdash; Demo Environment
      </p>
    </div>
  )
}

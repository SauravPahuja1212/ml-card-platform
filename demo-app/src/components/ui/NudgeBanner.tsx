interface NudgeBannerProps {
  message: string
  onDismiss: () => void
}

export function NudgeBanner({ message, onDismiss }: NudgeBannerProps) {
  return (
    <div
      role="status"
      data-testid="nudge-banner"
      className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 shadow-sm transition-all duration-300"
    >
      {/* Left accent bar */}
      <div className="mt-0.5 w-1 shrink-0 self-stretch rounded-full bg-amber-400" />

      {/* Icon + message */}
      <div className="flex flex-1 items-start gap-2">
        <span className="mt-0.5 text-amber-500" aria-hidden="true">
          ✨
        </span>
        <p className="text-sm text-amber-800">{message}</p>
      </div>

      {/* Dismiss button */}
      <button
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-auto shrink-0 rounded p-0.5 text-amber-500 transition-colors hover:bg-amber-100 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
      >
        <span aria-hidden="true" className="text-lg leading-none">
          ×
        </span>
      </button>
    </div>
  )
}

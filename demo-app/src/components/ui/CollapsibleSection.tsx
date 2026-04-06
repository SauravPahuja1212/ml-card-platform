import { useState } from 'react'

interface CollapsibleSectionProps {
  title: string
  collapsed?: boolean
  collapseReason?: string
  children: React.ReactNode
}

/**
 * Level 3 progressive assistance: COLLAPSE_SECTION.
 * Collapses optional sections with a smooth animation and an explanation label.
 * The user can always expand it — we never remove content.
 */
export function CollapsibleSection({
  title,
  collapsed = false,
  collapseReason,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(!collapsed)

  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden transition-all duration-300">
      <button
        type="button"
        onClick={() => setIsOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">{title}</span>
          {!isOpen && collapseReason && (
            <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              {collapseReason}
            </span>
          )}
        </div>
        <span className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      <div
        className={[
          'transition-all duration-300 overflow-hidden',
          isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0',
        ].join(' ')}
      >
        <div className="px-4 py-3">{children}</div>
      </div>
    </div>
  )
}

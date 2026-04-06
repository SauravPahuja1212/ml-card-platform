import React from 'react'

interface FormFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onFocus?: () => void
  onBlur?: () => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  error?: string
  optional?: boolean
  /**
   * hidden: completely removes the field from the DOM (legacy SIMPLIFY_FORM).
   * Prefer markOptional for UX-safe progressive assistance.
   */
  hidden?: boolean
  /**
   * markOptional: keeps the field visible but adds a "You can skip this for now"
   * label — Level 2 progressive assistance. Never removes the field.
   */
  markOptional?: boolean
  type?: 'text' | 'email' | 'tel' | 'number' | 'password'
  placeholder?: string
  highlighted?: boolean
  helpText?: string
}

export function FormField({
  id,
  label,
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  error,
  optional,
  hidden,
  markOptional,
  type = 'text',
  placeholder,
  highlighted,
  helpText,
}: FormFieldProps) {
  if (hidden) return null

  return (
    <div
      className={[
        'flex flex-col gap-1 transition-all duration-300',
        markOptional ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-gray-700">
          {label}
          {optional && (
            <span className="ml-1 text-xs font-normal text-gray-400">(Optional)</span>
          )}
        </label>
        {/* Level 2: MARK_OPTIONAL — keep visible, show skip hint */}
        {markOptional && (
          <span className="text-xs text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
            You can skip this for now
          </span>
        )}
      </div>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={[
          'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900',
          'placeholder:text-gray-400 outline-none transition-all duration-150',
          'focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
          error
            ? 'border-red-400 focus:ring-red-400 focus:border-red-400'
            : highlighted
              ? 'border-blue-400 ring-2 ring-blue-200'
              : 'border-gray-300',
        ]
          .filter(Boolean)
          .join(' ')}
      />
      {error && (
        <p className="flex items-center gap-1 text-xs text-red-600" role="alert">
          <span aria-hidden="true">✕</span>
          {error}
        </p>
      )}
      {helpText && !error && (
        <p
          className="flex items-center gap-1 text-xs text-blue-600 animate-fade-in"
          data-testid="field-help-text"
        >
          <span aria-hidden="true">ℹ</span>
          {helpText}
        </p>
      )}
    </div>
  )
}

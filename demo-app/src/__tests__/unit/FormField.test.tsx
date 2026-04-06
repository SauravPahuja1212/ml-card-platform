import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { FormField } from '../../components/ui/FormField'

describe('FormField', () => {
  const baseProps = {
    id: 'test-field',
    label: 'Test Label',
    value: '',
    onChange: vi.fn(),
  }

  it('renders label and input', () => {
    render(<FormField {...baseProps} />)
    expect(screen.getByLabelText('Test Label')).toBeInTheDocument()
  })

  it('label htmlFor matches input id', () => {
    render(<FormField {...baseProps} />)
    const label = screen.getByText('Test Label')
    expect(label).toHaveAttribute('for', 'test-field')
  })

  it('returns null when hidden is true', () => {
    const { container } = render(<FormField {...baseProps} hidden />)
    expect(container.firstChild).toBeNull()
  })

  it('shows (Optional) suffix when optional is true', () => {
    render(<FormField {...baseProps} optional />)
    expect(screen.getByText('(Optional)')).toBeInTheDocument()
  })

  it('does not show (Optional) when optional is false', () => {
    render(<FormField {...baseProps} />)
    expect(screen.queryByText('(Optional)')).not.toBeInTheDocument()
  })

  it('shows error message with icon when error is set', () => {
    render(<FormField {...baseProps} error="This field is required" />)
    expect(screen.getByRole('alert')).toHaveTextContent('This field is required')
    expect(screen.getByRole('alert')).toHaveTextContent('✕')
  })

  it('does not show error when error is not set', () => {
    render(<FormField {...baseProps} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows helpText with info icon when helpText is set', () => {
    render(<FormField {...baseProps} helpText="This is helpful" />)
    expect(screen.getByText(/This is helpful/)).toBeInTheDocument()
    expect(screen.getByText(/ℹ/)).toBeInTheDocument()
  })

  it('does not show helpText when error is also set (error takes priority)', () => {
    render(<FormField {...baseProps} error="Error!" helpText="Help text" />)
    expect(screen.queryByText(/Help text/)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('applies highlighted ring class when highlighted is true', () => {
    render(<FormField {...baseProps} highlighted />)
    const input = screen.getByRole('textbox')
    expect(input.className).toContain('ring-2')
    expect(input.className).toContain('border-blue-400')
  })

  it('does not apply highlight ring when highlighted is false', () => {
    render(<FormField {...baseProps} highlighted={false} />)
    const input = screen.getByRole('textbox')
    expect(input.className).not.toContain('border-blue-400')
  })

  it('calls onChange with new value', () => {
    const onChange = vi.fn()
    render(<FormField {...baseProps} onChange={onChange} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello' } })
    expect(onChange).toHaveBeenCalledWith('hello')
  })

  it('calls onFocus and onBlur handlers', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    render(<FormField {...baseProps} onFocus={onFocus} onBlur={onBlur} />)
    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    expect(onFocus).toHaveBeenCalledOnce()
    fireEvent.blur(input)
    expect(onBlur).toHaveBeenCalledOnce()
  })

  it('applies red border class when error is set', () => {
    render(<FormField {...baseProps} error="Error!" />)
    const input = screen.getByRole('textbox')
    expect(input.className).toContain('border-red-400')
  })
})

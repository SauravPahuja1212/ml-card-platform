import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { ProgressBar } from '../../components/ui/ProgressBar'

describe('ProgressBar', () => {
  it('renders the correct number of step circles', () => {
    render(<ProgressBar currentStep={1} totalSteps={4} />)
    // Each step has an aria-label
    expect(screen.getByLabelText('Step 1 active')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2 upcoming')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 3 upcoming')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 4 upcoming')).toBeInTheDocument()
  })

  it('step 1 of 4: step 1 is active, steps 2-4 are upcoming', () => {
    render(<ProgressBar currentStep={1} totalSteps={4} />)
    expect(screen.getByLabelText('Step 1 active')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2 upcoming')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 3 upcoming')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 4 upcoming')).toBeInTheDocument()
  })

  it('step 2 of 4: step 1 completed, step 2 active, steps 3-4 upcoming', () => {
    render(<ProgressBar currentStep={2} totalSteps={4} />)
    expect(screen.getByLabelText('Step 1 completed')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2 active')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 3 upcoming')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 4 upcoming')).toBeInTheDocument()
  })

  it('step 4 of 4: steps 1-3 completed, step 4 active', () => {
    render(<ProgressBar currentStep={4} totalSteps={4} />)
    expect(screen.getByLabelText('Step 1 completed')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2 completed')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 3 completed')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 4 active')).toBeInTheDocument()
  })

  it('shows checkmark for completed steps', () => {
    render(<ProgressBar currentStep={3} totalSteps={4} />)
    // Steps 1 and 2 should show checkmarks
    const completed1 = screen.getByLabelText('Step 1 completed')
    const completed2 = screen.getByLabelText('Step 2 completed')
    expect(completed1).toHaveTextContent('✓')
    expect(completed2).toHaveTextContent('✓')
  })

  it('shows step number for active and upcoming steps', () => {
    render(<ProgressBar currentStep={2} totalSteps={4} />)
    expect(screen.getByLabelText('Step 2 active')).toHaveTextContent('2')
    expect(screen.getByLabelText('Step 3 upcoming')).toHaveTextContent('3')
  })

  it('renders step labels when provided', () => {
    const labels = ['Personal', 'Employment', 'Identity', 'Review']
    render(<ProgressBar currentStep={1} totalSteps={4} stepLabels={labels} />)
    labels.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument()
    })
  })

  it('does not render labels when stepLabels not provided', () => {
    render(<ProgressBar currentStep={1} totalSteps={4} />)
    expect(screen.queryByText('Personal')).not.toBeInTheDocument()
  })
})

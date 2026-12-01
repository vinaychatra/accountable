import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { STAGES } from '@/lib/stages'
import { LateTag, Pill, StagePill, StatusPill } from './Pills'

describe('Pills', () => {
  it('label a stage and a status', () => {
    render(
      <>
        <StagePill stage="negotiation" />
        <StatusPill status="customer" />
      </>,
    )
    expect(screen.getByText('Negotiation')).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
  })

  it('show a label in its color, with or without the dot', () => {
    const look = STAGES.proposal
    render(
      <>
        <Pill look={look} />
        <Pill look={{ ...look, label: 'No dot' }} dot={false} />
      </>,
    )
    // jsdom doesn't resolve CSS variables, so this reads the pill's own style.
    const pill = screen.getByText('Proposal')
    expect(pill.style.color).toBe('var(--color-coral-text)')
    expect(pill.style.background).toBe('var(--color-coral-tint)')
    expect(screen.getByText('No dot')).toBeInTheDocument()
  })

  it('mark a late deal', () => {
    render(<LateTag />)
    expect(screen.getByText('Late')).toBeInTheDocument()
  })
})

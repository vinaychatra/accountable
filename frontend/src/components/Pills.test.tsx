import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
    const look = { label: 'Proposal', fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9' }
    render(
      <>
        <Pill look={look} />
        <Pill look={{ ...look, label: 'No dot' }} dot={false} />
      </>,
    )
    expect(screen.getByText('Proposal')).toHaveStyle({ color: '#A44A2B', background: '#FEEEE9' })
    expect(screen.getByText('No dot')).toBeInTheDocument()
  })

  it('mark a late deal', () => {
    render(<LateTag />)
    expect(screen.getByText('Late')).toBeInTheDocument()
  })
})

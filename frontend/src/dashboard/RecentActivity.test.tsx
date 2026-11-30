import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TimelineEntry } from '@/activities/api'
import { renderWithApp } from '@/test/render'
import { RecentActivity } from './RecentActivity'

const NOW = new Date(2026, 10, 29, 14, 0)

function entry(id: number, overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    id,
    type: 'note',
    description: 'A note',
    occurred_at: '2026-11-29T13:00:00',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    from_stage: null,
    to_stage: null,
    on: { kind: 'contact', id: 5, name: 'Jo Baker' },
    ...overrides,
  }
}

describe('RecentActivity', () => {
  it('lists each entry with its type, what happened, where and how long ago', () => {
    renderWithApp(
      <RecentActivity
        now={NOW}
        entries={[
          entry(3, {
            type: 'stage_change',
            description: 'Moved from Proposal to Negotiation',
            occurred_at: '2026-11-29T13:58:00',
            from_stage: 'proposal',
            to_stage: 'negotiation',
            on: { kind: 'deal', id: 7, name: 'Data migration' },
          }),
          entry(2, { type: 'call', description: 'Called about pricing', occurred_at: '2026-11-29T11:00:00' }),
          entry(1, { type: 'email', description: 'Sent the contract', occurred_at: '2026-11-28T09:00:00' }),
        ]}
      />,
    )
    const [moved, call, email] = screen.getAllByRole('listitem')
    expect(within(moved).getByLabelText('Stage change')).toBeInTheDocument()
    expect(moved).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(within(moved).getByRole('link', { name: 'Data migration' })).toHaveAttribute('href', '/deals/7')
    expect(moved).toHaveTextContent('2 minutes ago')
    expect(within(call).getByLabelText('Call')).toBeInTheDocument()
    expect(call).toHaveTextContent('Called about pricing')
    expect(within(call).getByRole('link', { name: 'Jo Baker' })).toHaveAttribute('href', '/contacts/5')
    expect(call).toHaveTextContent('3 hours ago')
    expect(within(email).getByLabelText('Email')).toBeInTheDocument()
    expect(email).toHaveTextContent('Yesterday')
  })

  it('shows a stage change’s own words when it has no stages', () => {
    renderWithApp(
      <RecentActivity now={NOW} entries={[entry(1, { type: 'stage_change', description: 'Moved stage' })]} />,
    )
    expect(screen.getByText('Moved stage')).toBeInTheDocument()
  })

  it('says when nothing is logged yet', () => {
    renderWithApp(<RecentActivity entries={[]} />)
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })
})

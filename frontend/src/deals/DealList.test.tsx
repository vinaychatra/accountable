import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithApp } from '@/test/render'
import type { Deal } from './api'
import { DealList } from './DealList'

const deal = (overrides: Partial<Deal>): Deal => ({
  id: 1,
  name: 'Website rebuild',
  stage: 'proposal',
  value: 12500,
  probability: 50,
  expected: 6250,
  close_date: '2026-12-20',
  is_late: false,
  position: 1,
  organization: null,
  contact: null,
  ...overrides,
})

describe('DealList', () => {
  it('lists each deal with a link, its value, stage and close date', () => {
    renderWithApp(
      <DealList
        deals={[
          deal({}),
          deal({ id: 2, name: 'Data migration', stage: 'negotiation', close_date: '2026-11-01', is_late: true }),
          deal({ id: 3, name: 'Support plan', stage: 'new', value: 900, close_date: null }),
        ]}
      />,
    )
    const [website, migration, support] = screen.getAllByRole('listitem')
    expect(within(website).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/1')
    expect(website).toHaveTextContent('$12,500')
    expect(website).toHaveTextContent('Proposal')
    expect(website).toHaveTextContent('Dec 20, 2026')
    expect(within(migration).getByText('Late')).toBeInTheDocument()
    expect(within(website).queryByText('Late')).not.toBeInTheDocument()
    expect(support).toHaveTextContent('$900')
    expect(support).not.toHaveTextContent('2026')
  })

  it('says when there are no deals', () => {
    renderWithApp(<DealList deals={[]} />)
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })
})

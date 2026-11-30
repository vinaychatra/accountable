import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, renderWithApp } from '@/test/render'
import type { Dashboard } from './api'
import { DashboardPage } from './DashboardPage'

const DASHBOARD: Dashboard = {
  headline: {
    revenue_this_month: 48000,
    won_this_month: 2,
    revenue_last_month: 30500,
    won_last_month: 1,
    open_value: 245000,
    open_count: 9,
    open_expected: 98250,
  },
  months: [
    { month: '2026-06', revenue: 12000, won: 1, lost: 0 },
    { month: '2026-07', revenue: 0, won: 0, lost: 1 },
    { month: '2026-08', revenue: 64000, won: 2, lost: 1 },
    { month: '2026-09', revenue: 22000, won: 1, lost: 0 },
    { month: '2026-10', revenue: 30500, won: 1, lost: 1 },
    { month: '2026-11', revenue: 48000, won: 2, lost: 0 },
  ],
  funnel: [
    { stage: 'new', label: 'New', value: 520000, count: 20, share: null },
    { stage: 'qualified', label: 'Qualified', value: 410000, count: 16, share: 79 },
    { stage: 'proposal', label: 'Proposal', value: 300000, count: 12, share: 73 },
    { stage: 'negotiation', label: 'Negotiation', value: 210000, count: 9, share: 70 },
    { stage: 'won', label: 'Won', value: 176500, count: 8, share: 84 },
  ],
  follow_ups: {
    overdue: [
      {
        id: 11,
        type: 'call',
        description: 'Call about the renewal',
        occurred_at: '2026-11-01T10:00:00',
        follow_up_date: '2026-11-20',
        follow_up_done: false,
        follow_up_state: 'overdue',
        from_stage: null,
        to_stage: null,
        on: { kind: 'contact', id: 5, name: 'Jo Baker' },
        days: -9,
      },
    ],
    upcoming: [],
  },
  recent: [
    {
      id: 21,
      type: 'email',
      description: 'Sent the proposal',
      occurred_at: '2026-11-28T16:00:00',
      follow_up_date: null,
      follow_up_done: false,
      follow_up_state: null,
      from_stage: null,
      to_stage: null,
      on: { kind: 'deal', id: 7, name: 'Data migration' },
    },
  ],
}

/** The charts draw only at a known size, which jsdom never has, so every box is given one. */
function giveElementsASize() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
}

const tableRows = (caption: string) =>
  within(screen.getByRole('table', { name: caption }))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 14, 0))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('DashboardPage', () => {
  it('shows outlines while the figures load', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    renderWithApp(<DashboardPage />)
    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true')
  })

  it('shows this month’s figures, the funnel, deals closed, follow-ups and recent activity', async () => {
    giveElementsASize()
    vi.stubGlobal('fetch', fakeFetch({ '/dashboard': DASHBOARD }).fetchMock)
    renderWithApp(<DashboardPage />)

    const hero = await screen.findByRole('region', { name: 'This month' })
    expect(document.title).toBe('Dashboard · Accountable')
    expect(within(hero).getByText('Sunday, Nov 29, 2026')).toBeInTheDocument()
    expect(within(hero).getByText('November so far')).toBeInTheDocument()
    expect(within(hero).getByTestId('revenue-this-month')).toHaveTextContent('$48,000USD won')
    expect(within(hero).getByText('From 2 deals. October brought in $30,500 from 1 deal.')).toBeInTheDocument()
    expect(within(hero).getByTestId('open-pipeline')).toHaveTextContent('$245,000USD')
    expect(within(hero).getByText('9 open deals')).toBeInTheDocument()
    expect(within(hero).getByTestId('expected-revenue')).toHaveTextContent('$98,250USD')
    expect(within(hero).getByTestId('deals-won')).toHaveTextContent('2')
    expect(within(hero).getByText('In November')).toBeInTheDocument()

    expect(tableRows('Revenue won by month')).toEqual([
      ['Month', 'Revenue won', 'Deals won'],
      ['Jun 2026', '$12,000', '1'],
      ['Jul 2026', '$0', '0'],
      ['Aug 2026', '$64,000', '2'],
      ['Sep 2026', '$22,000', '1'],
      ['Oct 2026', '$30,500', '1'],
      ['Nov 2026', '$48,000', '2'],
    ])
    expect(tableRows('Deals won and lost by month')).toEqual([
      ['Month', 'Won', 'Lost'],
      ['Jun 2026', '1', '0'],
      ['Jul 2026', '0', '1'],
      ['Aug 2026', '2', '1'],
      ['Sep 2026', '1', '0'],
      ['Oct 2026', '1', '1'],
      ['Nov 2026', '2', '0'],
    ])
    expect(tableRows('Value that reached each stage')).toEqual([
      ['Stage', 'Value', 'Deals', 'Carried on from the stage before'],
      ['New', '$520,000', '20', 'All deals'],
      ['Qualified', '$410,000', '16', '79%'],
      ['Proposal', '$300,000', '12', '73%'],
      ['Negotiation', '$210,000', '9', '70%'],
      ['Won', '$176,500', '8', '84%'],
    ])

    const followUps = screen.getByRole('region', { name: 'Follow-ups' })
    expect(within(followUps).getByText('Call about the renewal')).toBeInTheDocument()
    expect(within(followUps).getByText('1 overdue, 0 upcoming')).toBeInTheDocument()
    const recent = screen.getByRole('region', { name: 'Recent activity' })
    expect(within(recent).getByText('Sent the proposal')).toBeInTheDocument()
  })

  it('draws the charts, with the funnel’s steps and the latest revenue labelled', async () => {
    giveElementsASize()
    vi.stubGlobal('fetch', fakeFetch({ '/dashboard': DASHBOARD }).fetchMock)
    renderWithApp(<DashboardPage />)
    const funnel = await screen.findByRole('figure', { name: 'Sales funnel: the value that reached each stage' })
    const drawn = within(funnel).getByTestId('funnel')
    for (const text of ['Proposal', '$300,000', '12 deals', '73% carried on', 'All deals']) {
      expect(within(drawn).getByText(text)).toBeInTheDocument()
    }
    const revenue = within(screen.getByRole('figure', { name: 'Revenue won by month, last 6 months' })).getByTestId(
      'revenue-chart',
    )
    // Only the last point carries its value.
    expect(within(revenue).getByText('$48,000')).toBeInTheDocument()
    expect(within(revenue).queryByText('$30,500')).not.toBeInTheDocument()
    const closed = within(
      screen.getByRole('figure', { name: 'Deals won and lost by month, last 6 months' }),
    ).getByTestId('closed-chart')
    expect(within(closed).getByText('Aug')).toBeInTheDocument()
  })
})

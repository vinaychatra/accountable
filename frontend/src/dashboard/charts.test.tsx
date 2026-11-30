import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithApp } from '@/test/render'
import type { Dashboard } from './api'
import { DealsClosedChart } from './DealsClosedChart'
import { Funnel } from './Funnel'
import { RevenueChart } from './RevenueChart'

const MONTHS: Dashboard['months'] = [
  { month: '2026-08', revenue: 64000, won: 2, lost: 1 },
  { month: '2026-09', revenue: 0, won: 0, lost: 2 },
  { month: '2026-10', revenue: 22000, won: 1, lost: 0 },
]

const FUNNEL: Dashboard['funnel'] = [
  { stage: 'new', label: 'New', value: 520000, count: 20, share: null },
  { stage: 'qualified', label: 'Qualified', value: 410000, count: 16, share: 79 },
  { stage: 'won', label: 'Won', value: 176500, count: 1, share: 43 },
]

// The charts draw only at a known size, which jsdom never has, so every box is given one.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
})

afterEach(() => vi.restoreAllMocks())

/** Points at the chart, a third of the way across: the first of three months. */
function pointAt(chart: HTMLElement) {
  fireEvent.mouseMove(chart.querySelector('svg')!, { clientX: 110, clientY: 150 })
}

describe('RevenueChart', () => {
  it('shows a month’s revenue when it’s pointed at', async () => {
    renderWithApp(<RevenueChart months={MONTHS} />)
    pointAt(screen.getByTestId('revenue-chart'))
    expect(await screen.findByText('won from 2 deals', { exact: false })).toHaveTextContent('$64,000 won from 2 deals')
  })

  it('waits for its size before drawing, with its numbers there for screen readers', () => {
    vi.restoreAllMocks()
    renderWithApp(<RevenueChart months={MONTHS} />)
    expect(within(screen.getByTestId('revenue-chart')).queryByText('$22,000')).not.toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Revenue won by month' })).toHaveTextContent('Oct 2026$22,0001')
  })
})

describe('DealsClosedChart', () => {
  it('shows how many deals were won and lost in a month when it’s pointed at', async () => {
    renderWithApp(<DealsClosedChart months={MONTHS} />)
    pointAt(screen.getByTestId('closed-chart'))
    expect(await screen.findByText('2 deals won, 1 lost')).toBeInTheDocument()
  })

  it('counts up to the busiest month on its axis', () => {
    renderWithApp(<DealsClosedChart months={MONTHS} />)
    const chart = within(screen.getByTestId('closed-chart'))
    expect(chart.getByText('3')).toBeInTheDocument()
    expect(chart.queryByText('4')).not.toBeInTheDocument()
  })

  it('draws a busy month, with many deals closed', () => {
    renderWithApp(<DealsClosedChart months={[{ month: '2026-11', revenue: 90000, won: 9, lost: 3 }]} />)
    expect(within(screen.getByTestId('closed-chart')).getByText('Nov')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Deals won and lost by month' })).toHaveTextContent('Nov 202693')
  })
})

describe('Funnel', () => {
  it('labels each step beside its band', () => {
    renderWithApp(<Funnel steps={FUNNEL} />)
    const funnel = within(screen.getByTestId('funnel'))
    for (const text of ['Qualified', '$410,000', '16 deals', '79% carried on', 'All deals', '1 deal']) {
      expect(funnel.getByText(text)).toBeInTheDocument()
    }
  })

  it('shows a step’s value and deals when its band is pointed at', async () => {
    renderWithApp(<Funnel steps={FUNNEL} />)
    fireEvent.mouseEnter(screen.getByTestId('funnel').querySelector('path')!)
    expect(await screen.findByText('from 20 deals', { exact: false })).toHaveTextContent('$520,000 from 20 deals')
  })
})

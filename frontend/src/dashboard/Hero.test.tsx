import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithApp } from '@/test/render'
import type { Dashboard } from './api'
import { Hero } from './Hero'

const NOW = new Date(2026, 2, 3, 9, 0)

const DASHBOARD: Dashboard = {
  headline: {
    revenue_this_month: 0,
    won_this_month: 0,
    revenue_last_month: 15000,
    won_last_month: 2,
    open_value: 9000,
    open_count: 1,
    open_expected: 900,
  },
  months: [],
  funnel: [],
  follow_ups: { overdue: [], upcoming: [] },
  recent: [],
}

describe('Hero', () => {
  it('says when no deals are won yet this month, and compares with last month', () => {
    renderWithApp(<Hero dashboard={DASHBOARD} now={NOW} />)
    expect(screen.getByText('Tuesday, Mar 3, 2026')).toBeInTheDocument()
    expect(screen.getByText('March so far')).toBeInTheDocument()
    expect(screen.getByTestId('revenue-this-month')).toHaveTextContent('$0USD won')
    expect(screen.getByText('No deals won yet. February brought in $15,000 from 2 deals.')).toBeInTheDocument()
    expect(screen.getByText('1 open deal')).toBeInTheDocument()
    expect(screen.getByText('In March')).toBeInTheDocument()
  })
})

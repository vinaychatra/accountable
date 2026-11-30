import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import type { Dashboard, FollowUp } from './api'
import { FollowUps } from './FollowUps'

const NOW = new Date(2026, 10, 29, 14, 0)

function followUp(
  id: number,
  description: string,
  date: string,
  state: 'overdue' | 'upcoming',
  days: number,
): FollowUp {
  return {
    id,
    type: 'call',
    description,
    occurred_at: '2026-11-10T10:00:00',
    follow_up_date: date,
    follow_up_done: false,
    follow_up_state: state,
    from_stage: null,
    to_stage: null,
    on: { kind: 'deal', id: 7, name: 'Data migration' },
    days,
  }
}

const FOLLOW_UPS: Dashboard['follow_ups'] = {
  overdue: [
    followUp(1, 'Send the revised quote', '2026-11-24', 'overdue', -5),
    followUp(2, 'Call Marcus', '2026-11-26', 'overdue', -3),
  ],
  upcoming: [
    followUp(3, 'Prepare the demo', '2026-11-29', 'upcoming', 0),
    followUp(4, 'Confirm pricing', '2026-11-30', 'upcoming', 1),
    followUp(5, 'Check in', '2026-12-02', 'upcoming', 3),
  ],
}

afterEach(() => vi.unstubAllGlobals())

describe('FollowUps', () => {
  it('lists overdue first, then upcoming, with how late or when', () => {
    renderWithApp(<FollowUps followUps={FOLLOW_UPS} now={NOW} />)
    const items = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(items).toEqual([
      expect.stringContaining('Send the revised quote'),
      expect.stringContaining('Call Marcus'),
      expect.stringContaining('Prepare the demo'),
      expect.stringContaining('Confirm pricing'),
      expect.stringContaining('Check in'),
    ])
    expect(items[0]).toContain('Overdue: 5 days overdue')
    expect(items[2]).toContain('Today')
    expect(items[3]).toContain('Tomorrow')
    expect(items[4]).toContain('Dec 2')
    expect(screen.getByText('2 overdue, 3 upcoming')).toBeInTheDocument()
  })

  it('sends the change when one is ticked, and takes it off the list', async () => {
    const fake = fakeFetch({ 'PUT /activities/3/done': () => jsonResponse({}) })
    vi.stubGlobal('fetch', fake.fetchMock)
    const user = userEvent.setup()
    renderWithApp(<FollowUps followUps={FOLLOW_UPS} now={NOW} />)
    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Prepare the demo' }))
    expect(screen.queryByText('Prepare the demo')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(fake.calls).toContainEqual({ method: 'PUT', path: '/activities/3/done', body: { done: true } }),
    )
  })

  it('puts a follow-up back, and says so, when marking it done fails', async () => {
    const fake = fakeFetch({ 'PUT /activities/4/done': () => jsonResponse({ detail: 'Something went wrong.' }, 400) })
    vi.stubGlobal('fetch', fake.fetchMock)
    const user = userEvent.setup()
    renderWithApp(
      <>
        <FollowUps followUps={FOLLOW_UPS} now={NOW} />
        <Toaster />
      </>,
    )
    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Confirm pricing' }))
    expect(await screen.findByText("Couldn't mark the follow-up done. Try again.")).toBeInTheDocument()
    expect(screen.getByText('Confirm pricing')).toBeInTheDocument()
  })

  it('says when nothing is due', () => {
    renderWithApp(<FollowUps followUps={{ overdue: [], upcoming: [] }} />)
    expect(screen.getByText('Nothing due in the next 7 days.')).toBeInTheDocument()
    expect(screen.getByText('0 overdue, 0 upcoming')).toBeInTheDocument()
  })
})

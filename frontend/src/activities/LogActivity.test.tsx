import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import { ActivityForm } from './ActivityForm'
import type { TimelineEntry } from './api'
import { LogActivity } from './LogActivity'

let calls: { method: string; path: string; body: unknown }[]

beforeEach(() => {
  // Only the date is faked, so timers and user events run as usual.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 9, 0, 0))
  const fake = fakeFetch({
    'POST /activities': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }, 201),
    'PUT /activities/7': (body: unknown) => jsonResponse({ id: 7, ...(body as object) }),
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('when a logged activity happened', () => {
  it('is the moment it is logged, not when the page opened, unless the user changed it', async () => {
    renderWithApp(<LogActivity on={{ deal_id: 3 }} />)
    vi.setSystemTime(new Date(2026, 10, 29, 15, 0, 0)) // six hours later
    await userEvent.type(screen.getByLabelText('Description'), 'Called about the quote')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    // No time is sent, so the backend stamps the moment it saves it, to the second.
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toMatchObject({ description: 'Called about the quote', occurred_at: null, deal_id: 3 })
  })

  it('is the time the user typed when they changed it', async () => {
    renderWithApp(<LogActivity on={{ contact_id: 4 }} />)
    await userEvent.type(screen.getByLabelText('Description'), 'Met at the trade show')
    const when = screen.getByLabelText('When it happened')
    await userEvent.clear(when)
    await userEvent.type(when, '2026-11-28T10:30')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toMatchObject({ occurred_at: '2026-11-28T10:30', contact_id: 4 })
  })
})

describe('editing an activity', () => {
  it('keeps the seconds of a time it leaves unchanged', async () => {
    const entry: TimelineEntry = {
      id: 7,
      type: 'call',
      description: 'Called about the quote',
      occurred_at: '2026-11-28T10:30:45',
      follow_up_date: null,
      follow_up_done: false,
      follow_up_state: null,
      from_stage: null,
      to_stage: null,
      on: { kind: 'deal', id: 3, name: 'Website rebuild' },
    }
    renderWithApp(<ActivityForm entry={entry} onOpenChange={vi.fn()} />)
    const description = await screen.findByLabelText(/Description/)
    await userEvent.type(description, ' again')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toMatchObject({ description: 'Called about the quote again', occurred_at: '2026-11-28T10:30:45' })
  })
})

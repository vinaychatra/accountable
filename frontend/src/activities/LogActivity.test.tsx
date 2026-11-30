import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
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
    expect(calls[0].body).toMatchObject({
      description: 'Called about the quote again',
      occurred_at: '2026-11-28T10:30:45',
    })
  })
})

describe('the Log activity box', () => {
  function stubSave(onSave: () => Response) {
    const fake = fakeFetch({ 'POST /activities': onSave })
    calls = fake.calls
    vi.stubGlobal('fetch', fake.fetchMock)
  }

  function renderBox() {
    renderWithApp(
      <>
        <LogActivity on={{ contact_id: 4 }} />
        <Toaster />
      </>,
    )
    return userEvent.setup()
  }

  it('starts as a note, logs the type and follow-up chosen, then clears', async () => {
    const user = renderBox()
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Call' }))
    // Pressing the chosen type again keeps it chosen.
    await user.click(screen.getByRole('radio', { name: 'Call' }))
    await user.type(screen.getByLabelText('Description'), 'Called about the quote')
    await user.type(screen.getByLabelText('Follow-up'), '2026-12-01')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(screen.getByLabelText('Description')).toHaveValue(''))
    expect(calls[0].body).toEqual({
      type: 'call',
      description: 'Called about the quote',
      occurred_at: null,
      follow_up_date: '2026-12-01',
      follow_up_done: false,
      contact_id: 4,
    })
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
    expect(screen.getByLabelText('Follow-up')).toHaveValue('')
  })

  it('asks for a description and a time that isn’t in the future', async () => {
    const user = renderBox()
    const when = screen.getByLabelText('When it happened')
    await user.clear(when)
    await user.type(when, '2026-12-25T10:00')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Enter a description.')).toBeInTheDocument()
    expect(screen.getByText("This can't be in the future.")).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })

  it('shows the backend’s error under its field, and keeps what was typed', async () => {
    stubSave(() => jsonResponse({ detail: 'Check the highlighted fields.', fields: { description: 'Too long.' } }, 422))
    const user = renderBox()
    await user.type(screen.getByLabelText('Description'), 'Called about the quote')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Too long.')).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toHaveValue('Called about the quote')
  })

  it('says so when logging fails', async () => {
    stubSave(() => jsonResponse({ detail: 'Something went wrong.' }, 500))
    const user = renderBox()
    await user.type(screen.getByLabelText('Description'), 'Called about the quote')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText("Couldn't save the activity. Try again.")).toBeInTheDocument()
  })
})

describe('the "When it happened" field', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }))

  it('keeps up with the clock while the user hasn’t changed it', () => {
    vi.setSystemTime(new Date(2026, 10, 29, 9, 0, 0))
    renderWithApp(<LogActivity on={{ contact_id: 4 }} />)
    const when = screen.getByLabelText('When it happened')
    expect(when).toHaveValue('2026-11-29T09:00')
    vi.setSystemTime(new Date(2026, 10, 29, 9, 2, 0))
    act(() => vi.advanceTimersByTime(15_000))
    expect(when).toHaveValue('2026-11-29T09:02')
  })

  it('stays at the time the user typed', () => {
    vi.setSystemTime(new Date(2026, 10, 29, 9, 0, 0))
    renderWithApp(<LogActivity on={{ contact_id: 4 }} />)
    const when = screen.getByLabelText('When it happened')
    fireEvent.change(when, { target: { value: '2026-11-28T16:45' } })
    vi.setSystemTime(new Date(2026, 10, 29, 9, 2, 0))
    act(() => vi.advanceTimersByTime(15_000))
    expect(when).toHaveValue('2026-11-28T16:45')
  })
})

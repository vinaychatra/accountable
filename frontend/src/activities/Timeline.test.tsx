import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import type { TimelineEntry } from './api'
import { Timeline } from './Timeline'

function entry(fields: Partial<TimelineEntry> & Pick<TimelineEntry, 'id' | 'type' | 'description'>): TimelineEntry {
  return {
    occurred_at: '2026-11-20T10:30:45',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    from_stage: null,
    to_stage: null,
    on: { kind: 'contact', id: 4, name: 'Dana Whitfield' },
    ...fields,
  }
}

const CALL = entry({ id: 1, type: 'call', description: 'Called about the quote' })
const OVERDUE = entry({
  id: 2,
  type: 'note',
  description: 'Send the revised quote',
  follow_up_date: '2026-11-27',
  follow_up_state: 'overdue',
})
const UPCOMING = entry({
  id: 3,
  type: 'email',
  description: 'Asked for the floor plan',
  follow_up_date: '2026-12-02',
  follow_up_state: 'upcoming',
})
const LATER = entry({
  id: 4,
  type: 'note',
  description: 'Check in after the holidays',
  follow_up_date: '2027-01-10',
  follow_up_state: 'later',
})
const DONE = entry({
  id: 5,
  type: 'call',
  description: 'Confirmed the delivery date',
  follow_up_date: '2026-11-25',
  follow_up_done: true,
  follow_up_state: 'done',
})
const STAGE_CHANGE = entry({
  id: 6,
  type: 'stage_change',
  description: 'Moved from Qualified to Proposal',
  from_stage: 'qualified',
  to_stage: 'proposal',
  on: { kind: 'deal', id: 9, name: 'Website rebuild' },
})

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({
    'PUT /activities/1': (body: unknown) => jsonResponse({ ...CALL, ...(body as object) }),
    'PUT /activities/2/done': (body: unknown) =>
      jsonResponse({ ...OVERDUE, follow_up_done: (body as { done: boolean }).done }),
    'PUT /activities/5/done': (body: unknown) =>
      jsonResponse({ ...DONE, follow_up_done: (body as { done: boolean }).done }),
    'DELETE /activities/2': () => new Response(null, { status: 204 }),
    ...routes,
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

beforeEach(() => {
  // Only the date is faked, so timers and user events run as usual.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 9, 0, 0))
  backend()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function renderTimeline(
  entries: TimelineEntry[],
  on: { contact_id: number } | { deal_id: number } = { contact_id: 4 },
) {
  renderWithApp(
    <>
      <Timeline entries={entries} on={on} />
      <Toaster />
    </>,
  )
  return userEvent.setup()
}

const sent = (method: string) => calls.filter((call) => call.method === method)

describe('the timeline', () => {
  it('says when nothing is logged yet, under the Log activity box', () => {
    renderTimeline([])
    expect(screen.getByRole('form', { name: 'Log activity' })).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('shows each entry with its type, description and when it happened', () => {
    renderTimeline([CALL])
    const call = screen.getByRole('listitem', { name: 'Call: Called about the quote' })
    expect(within(call).getByText('Called about the quote')).toBeInTheDocument()
    expect(within(call).getByText('Call, Nov 20, 2026, 10:30 AM')).toBeInTheDocument()
  })

  it('shows a stage change with its two stages, and no Edit or Delete', () => {
    renderTimeline([STAGE_CHANGE], { deal_id: 9 })
    const change = screen.getByRole('listitem', { name: 'Moved from Qualified to Proposal' })
    expect(within(change).getByText('Qualified')).toBeInTheDocument()
    expect(within(change).getByText('Proposal')).toBeInTheDocument()
    expect(within(change).queryByRole('button')).not.toBeInTheDocument()
  })

  it('marks entries from a contact’s deals with the deal’s name and a link to it', () => {
    renderTimeline([STAGE_CHANGE, CALL])
    const change = screen.getByRole('listitem', { name: 'Moved from Qualified to Proposal' })
    expect(within(change).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/9')
    expect(within(change).getByText(/On deal:/)).toBeInTheDocument()
    const call = screen.getByRole('listitem', { name: 'Call: Called about the quote' })
    expect(within(call).queryByText(/On deal:/)).not.toBeInTheDocument()
  })

  it('doesn’t name the deal on the deal’s own timeline', () => {
    renderTimeline([STAGE_CHANGE], { deal_id: 9 })
    expect(screen.queryByText(/On deal:/)).not.toBeInTheDocument()
  })
})

describe('follow-ups', () => {
  it('show their date and state: overdue, upcoming, later or done', () => {
    renderTimeline([OVERDUE, UPCOMING, LATER, DONE])
    const follow = (name: string) => within(screen.getByRole('listitem', { name }))
    expect(follow('Note: Send the revised quote').getByText('Follow-up Nov 27')).toBeInTheDocument()
    expect(follow('Note: Send the revised quote').getByText('2 days overdue')).toBeInTheDocument()
    expect(follow('Email: Asked for the floor plan').getByText('Upcoming, in 3 days')).toBeInTheDocument()
    expect(follow('Note: Check in after the holidays').getByText('Follow-up Jan 10, 2027')).toBeInTheDocument()
    expect(follow('Note: Check in after the holidays').getByText('Upcoming')).toBeInTheDocument()
    expect(follow('Call: Confirmed the delivery date').getByText('Done')).toBeInTheDocument()
  })

  it('show only the date when the backend gives no state', () => {
    renderTimeline([{ ...OVERDUE, follow_up_state: null }])
    expect(screen.getByText('Follow-up Nov 27')).toBeInTheDocument()
    expect(screen.queryByText('2 days overdue')).not.toBeInTheDocument()
  })

  it('are marked done with their tick box', async () => {
    const user = renderTimeline([OVERDUE])
    const box = screen.getByRole('checkbox', { name: 'Mark done: Send the revised quote' })
    expect(box).not.toBeChecked()
    await user.click(box)
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0]).toMatchObject({ path: '/activities/2/done', body: { done: true } })
  })

  it('are brought back by un-ticking', async () => {
    const user = renderTimeline([DONE])
    const box = screen.getByRole('checkbox', { name: 'Mark not done: Confirmed the delivery date' })
    expect(box).toBeChecked()
    await user.click(box)
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0]).toMatchObject({ path: '/activities/5/done', body: { done: false } })
  })

  it('say so when the change can’t be saved', async () => {
    backend({ 'PUT /activities/2/done': () => jsonResponse({ detail: 'Something went wrong.' }, 500) })
    const user = renderTimeline([OVERDUE])
    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Send the revised quote' }))
    expect(await screen.findByText("Couldn't change the follow-up. Try again.")).toBeInTheDocument()
  })
})

describe('editing an entry', () => {
  async function openEdit(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Edit call: Called about the quote' }))
    return screen.findByRole('dialog', { name: 'Edit activity' })
  }

  it('opens the activity form filled in, and saves the changes', async () => {
    const user = renderTimeline([CALL])
    const form = await openEdit(user)
    expect(within(form).getByRole('radio', { name: 'Call' })).toBeChecked()
    expect(within(form).getByLabelText(/Description/)).toHaveValue('Called about the quote')
    expect(within(form).getByLabelText(/When it happened/)).toHaveValue('2026-11-20T10:30')
    expect(within(form).getByRole('checkbox', { name: 'Done' })).not.toBeChecked()

    await user.click(within(form).getByRole('radio', { name: 'Email' }))
    await user.type(within(form).getByLabelText('Follow-up'), '2026-12-05')
    await user.click(within(form).getByRole('checkbox', { name: 'Done' }))
    await user.click(within(form).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(sent('PUT')[0]).toMatchObject({
      path: '/activities/1',
      body: {
        type: 'email',
        description: 'Called about the quote',
        occurred_at: '2026-11-20T10:30:45',
        follow_up_date: '2026-12-05',
        follow_up_done: true,
      },
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('sends a time the user changed, and no follow-up date when it is cleared', async () => {
    const user = renderTimeline([{ ...CALL, follow_up_date: '2026-12-01', follow_up_state: 'upcoming' }])
    const form = await openEdit(user)
    const when = within(form).getByLabelText(/When it happened/)
    await user.clear(when)
    await user.type(when, '2026-11-21T08:15')
    await user.clear(within(form).getByLabelText('Follow-up'))
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0].body).toMatchObject({ occurred_at: '2026-11-21T08:15', follow_up_date: null })
  })

  it('asks for a description and a time that isn’t in the future', async () => {
    const user = renderTimeline([CALL])
    const form = await openEdit(user)
    await user.clear(within(form).getByLabelText(/Description/))
    const when = within(form).getByLabelText(/When it happened/)
    await user.clear(when)
    await user.type(when, '2026-12-25T10:00')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await within(form).findByText('Enter a description.')).toBeInTheDocument()
    expect(within(form).getByText("This can't be in the future.")).toBeInTheDocument()
    expect(sent('PUT')).toHaveLength(0)
  })

  it('shows the backend’s error under its field', async () => {
    backend({
      'PUT /activities/1': () =>
        jsonResponse(
          { detail: 'Check the highlighted fields.', fields: { follow_up_date: 'Enter a valid date.' } },
          422,
        ),
    })
    const user = renderTimeline([CALL])
    const form = await openEdit(user)
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await within(form).findByText('Enter a valid date.')).toBeInTheDocument()
  })

  it('says so when a save fails', async () => {
    backend({ 'PUT /activities/1': () => jsonResponse({ detail: 'Something went wrong.' }, 500) })
    const user = renderTimeline([CALL])
    const form = await openEdit(user)
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("Couldn't save the activity. Try again.")).toBeInTheDocument()
  })

  it('closes on Cancel without saving', async () => {
    const user = renderTimeline([CALL])
    const form = await openEdit(user)
    await user.click(within(form).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent('PUT')).toHaveLength(0)
  })
})

describe('deleting an entry', () => {
  it('asks first, naming the activity type, then deletes it', async () => {
    const user = renderTimeline([OVERDUE])
    await user.click(screen.getByRole('button', { name: 'Delete note: Send the revised quote' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this note?' })
    expect(within(dialog).getByText("This note will be deleted. This can't be undone.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(sent('DELETE')[0].path).toBe('/activities/2')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})

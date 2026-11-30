import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { todayIso } from '@/lib/format'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import type { Deal } from './api'
import { DealForm } from './DealForm'

const META = {
  stages: [
    { key: 'new', label: 'New', probability: 10, open: true },
    { key: 'qualified', label: 'Qualified', probability: 25, open: true },
    { key: 'proposal', label: 'Proposal', probability: 50, open: true },
    { key: 'negotiation', label: 'Negotiation', probability: 75, open: true },
    { key: 'won', label: 'Won', probability: 100, open: false },
    { key: 'lost', label: 'Lost', probability: 0, open: false },
  ],
  statuses: [],
  activity_types: [],
}

let calls: { method: string; path: string; body: unknown }[]

function backend(onSave?: (body: unknown) => Response) {
  const fake = fakeFetch({
    '/meta': META,
    '/organizations': [],
    '/contacts': [],
    'POST /deals': onSave ?? ((body: unknown) => jsonResponse({ id: 1, ...(body as object) }, 201)),
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

beforeEach(() => backend())
afterEach(() => vi.unstubAllGlobals())

async function openForm() {
  renderWithApp(<DealForm open onOpenChange={vi.fn()} />)
  return screen.findByRole('textbox', { name: /Name/ })
}

describe('DealForm', () => {
  it('fills in a stage’s probability, and keeps one typed after that', async () => {
    const user = userEvent.setup()
    await openForm()
    const probability = screen.getByRole('spinbutton', { name: 'Probability of close' })
    expect(probability).toHaveValue(10)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'proposal')
    expect(probability).toHaveValue(50)
    await user.clear(probability)
    await user.type(probability, '60')
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Website rebuild')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
      name: 'Website rebuild',
      stage: 'proposal',
      probability: 60,
    })
  })

  it('locks Won at 100% and sets the close date to today', async () => {
    const user = userEvent.setup()
    await openForm()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'won')
    const probability = screen.getByRole('spinbutton', { name: 'Probability of close' })
    expect(probability).toHaveValue(100)
    expect(probability).toHaveAttribute('readonly')
    expect(screen.getByLabelText(/Closed/)).toHaveValue(todayIso())
  })

  it('takes digits only in the value, with "$" and separators', async () => {
    const user = userEvent.setup()
    await openForm()
    const value = screen.getByRole('textbox', { name: 'Value' })
    await user.type(value, '12a500')
    expect(value).toHaveValue('$12,500')
  })

  it('asks for a name', async () => {
    const user = userEvent.setup()
    await openForm()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows an error from the backend under its field', async () => {
    backend(() =>
      jsonResponse(
        {
          detail: 'Check the highlighted fields.',
          fields: { contact_id: 'This contact doesn’t exist. It may have been deleted.' },
        },
        422,
      ),
    )
    const user = userEvent.setup()
    await openForm()
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Website rebuild')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This contact doesn’t exist. It may have been deleted.')).toBeInTheDocument()
  })
})

describe('DealForm with organizations and contacts', () => {
  const HARBOUR = { id: 3, name: 'Harbour Freight', industry: 'Logistics' }
  const JO = {
    id: 5,
    name: 'Jo Baker',
    email: null,
    phone: null,
    job_title: null,
    status: 'customer',
    organization: { id: 3, name: 'Harbour Freight' },
    last_activity: null,
  }
  const WEBSITE: Deal = {
    id: 1,
    name: 'Website rebuild',
    stage: 'proposal',
    value: 12500,
    probability: 50,
    expected: 6250,
    close_date: '2026-12-20',
    is_late: false,
    position: 1,
    organization: { id: 3, name: 'Harbour Freight' },
    contact: { id: 5, name: 'Jo Baker' },
  }

  beforeEach(() => {
    // The contact picker scrolls its chosen option into view, which jsdom can't do.
    Element.prototype.scrollIntoView ??= () => {}
    const fake = fakeFetch({
      '/meta': META,
      '/organizations': [HARBOUR],
      '/contacts': [JO],
      'POST /deals': (body: unknown) => jsonResponse({ id: 2, ...(body as object) }, 201),
      'PUT /deals/1': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }),
    })
    calls = fake.calls
    vi.stubGlobal('fetch', fake.fetchMock)
  })

  const sent = (method: string) => calls.find((c) => c.method === method)?.body

  it('saves changes to a deal being edited, and closes', async () => {
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithApp(<DealForm open deal={WEBSITE} onOpenChange={onOpenChange} />)
    const name = await screen.findByRole('textbox', { name: /Name/ })
    expect(await screen.findByRole('combobox', { name: 'Organization' })).toHaveTextContent('Harbour Freight')
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Jo Baker')
    expect(screen.getByLabelText('Expected close')).toHaveValue('2026-12-20')
    await user.clear(name)
    await user.type(name, 'Website and shop rebuild')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(sent('PUT')).toEqual({
      name: 'Website and shop rebuild',
      organization_id: 3,
      contact_id: 5,
      stage: 'proposal',
      value: 12500,
      probability: 50,
      close_date: '2026-12-20',
    })
  })

  it('gives a won deal with no close date today’s date', async () => {
    renderWithApp(
      <DealForm open deal={{ ...WEBSITE, stage: 'won', probability: 100, close_date: null }} onOpenChange={vi.fn()} />,
    )
    expect(await screen.findByLabelText(/Closed/)).toHaveValue(todayIso())
  })

  it('starts a new deal with the stage and organization it was added from', async () => {
    renderWithApp(<DealForm open initial={{ stage: 'lost', organizationId: 3 }} onOpenChange={vi.fn()} />)
    await screen.findByRole('textbox', { name: /Name/ })
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('lost')
    expect(screen.getByRole('spinbutton', { name: 'Probability of close' })).toHaveValue(0)
    expect(screen.getByLabelText(/Closed/)).toHaveValue(todayIso())
    expect(await screen.findByRole('combobox', { name: 'Organization' })).toHaveTextContent('Harbour Freight')
  })

  it('fills in the main contact’s organization when none is chosen', async () => {
    const user = userEvent.setup()
    renderWithApp(<DealForm open onOpenChange={vi.fn()} />)
    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Fleet tracking')
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent('No organization')
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
    await user.click(await screen.findByRole('option', { name: /Jo Baker/ }))
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent('Harbour Freight')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('POST')).toMatchObject({ organization_id: 3, contact_id: 5 }))
  })

  it('asks for a close date on a won deal', async () => {
    const user = userEvent.setup()
    renderWithApp(<DealForm open onOpenChange={vi.fn()} />)
    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Fleet tracking')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'won')
    await user.clear(screen.getByLabelText(/Closed/))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('A won or lost deal needs a close date.')).toBeInTheDocument()
    expect(sent('POST')).toBeUndefined()
  })
})

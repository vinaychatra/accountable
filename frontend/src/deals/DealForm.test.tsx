import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { todayIso } from '@/lib/format'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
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
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ name: 'Website rebuild', stage: 'proposal', probability: 60 })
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
    backend(() => jsonResponse({ detail: 'Check the highlighted fields.', fields: { contact_id: 'This contact doesn’t exist. It may have been deleted.' } }, 422))
    const user = userEvent.setup()
    await openForm()
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Website rebuild')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This contact doesn’t exist. It may have been deleted.')).toBeInTheDocument()
  })
})

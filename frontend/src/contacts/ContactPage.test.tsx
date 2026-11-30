import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Deal } from '@/deals/api'
import { fakeFetch, jsonResponse } from '@/test/render'
import type { ContactDetail } from './api'
import { ContactPage } from './ContactPage'

const META = {
  stages: [
    { key: 'new', label: 'New', probability: 10, open: true },
    { key: 'won', label: 'Won', probability: 100, open: false },
    { key: 'lost', label: 'Lost', probability: 0, open: false },
  ],
  statuses: [],
  activity_types: [],
}

const DEAL: Deal = {
  id: 5,
  name: 'Website rebuild',
  stage: 'proposal',
  value: 12500,
  probability: 50,
  expected: 6250,
  close_date: null,
  is_late: false,
  position: 0,
  organization: { id: 10, name: 'Acme Freight' },
  contact: { id: 1, name: 'Dana Whitfield' },
}

const DANA: ContactDetail = {
  id: 1,
  name: 'Dana Whitfield',
  email: 'dana@acme.example',
  phone: '555-0100',
  job_title: 'Operations lead',
  status: 'customer',
  organization: { id: 10, name: 'Acme Freight' },
  deals: [DEAL],
  timeline: [
    {
      id: 30,
      type: 'call',
      description: 'Called about the quote',
      occurred_at: '2026-11-20T10:30:00',
      follow_up_date: null,
      follow_up_done: false,
      follow_up_state: null,
      from_stage: null,
      to_stage: null,
      on: { kind: 'contact', id: 1, name: 'Dana Whitfield' },
    },
  ],
}

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({
    '/contacts/1': DANA,
    '/contacts': [{ ...DANA, last_activity: null }],
    '/organizations': [{ id: 10, name: 'Acme Freight', industry: null, website: null, notes: null }],
    '/meta': META,
    'PUT /contacts/1': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }),
    'POST /deals': (body: unknown) => jsonResponse({ id: 6, ...(body as object) }, 201),
    '/contacts/1/delete-impact': { activities: 1, deals: 1 },
    'DELETE /contacts/1': () => new Response(null, { status: 204 }),
    ...routes,
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

function renderPage(path = '/contacts/1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TooltipProvider>
          <Routes>
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/contacts" element={<h1>Contacts table</h1>} />
          </Routes>
        </TooltipProvider>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const sent = (method: string) => calls.filter((call) => call.method === method)

async function openPage() {
  const user = renderPage()
  await screen.findByRole('heading', { name: 'Dana Whitfield', level: 1 })
  return user
}

describe('ContactPage', () => {
  it('shows the contact’s details, with links to the organization and the mail app', async () => {
    backend()
    await openPage()
    expect(screen.getByText('Customer')).toBeInTheDocument()
    expect(screen.getByText('Operations lead')).toBeInTheDocument()
    expect(screen.getByText('555-0100')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Acme Freight' })).toHaveAttribute('href', '/organizations/10')
    expect(screen.getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute('href', 'mailto:dana@acme.example')
  })

  it('shows None for details the contact doesn’t have', async () => {
    backend({
      '/contacts/1': { ...DANA, email: null, phone: null, job_title: null, organization: null, deals: [] },
    })
    await openPage()
    expect(screen.getAllByText('None')).toHaveLength(4)
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  it('lists the deals they’re the main contact on, and their timeline', async () => {
    backend()
    await openPage()
    const deals = screen.getByRole('region', { name: 'Deals as main contact' })
    expect(within(deals).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/5')
    const timeline = screen.getByRole('region', { name: 'Timeline' })
    expect(within(timeline).getByRole('listitem', { name: 'Call: Called about the quote' })).toBeInTheDocument()
  })

  it('says a contact that doesn’t exist may have been deleted', async () => {
    backend({ '/contacts/1': undefined })
    renderPage()
    expect(
      await screen.findByRole('heading', { name: "This contact doesn't exist. It may have been deleted." }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to contacts' })).toHaveAttribute('href', '/contacts')
  })

  it('says the same for an address that isn’t a contact id', () => {
    backend()
    renderPage('/contacts/abc')
    expect(
      screen.getByRole('heading', { name: "This contact doesn't exist. It may have been deleted." }),
    ).toBeInTheDocument()
  })

  it('edits the contact', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const form = await screen.findByRole('dialog', { name: 'Edit contact' })
    const phone = within(form).getByLabelText('Phone')
    await user.clear(phone)
    await user.type(phone, '555-0101')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0]).toMatchObject({ path: '/contacts/1', body: { name: 'Dana Whitfield', phone: '555-0101' } })
  })

  it('adds a deal with this contact and their organization already chosen', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const form = await screen.findByRole('dialog', { name: 'New deal' })
    await user.type(within(form).getByRole('textbox', { name: /Name/ }), 'Fleet tracking')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('POST')).toHaveLength(1))
    expect(sent('POST')[0]).toMatchObject({
      path: '/deals',
      body: { name: 'Fleet tracking', contact_id: 1, organization_id: 10 },
    })
  })

  it('deletes the contact after saying what happens to their records, and goes back to the table', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Dana Whitfield?' })
    expect(
      await within(dialog).findByText(
        "Their 1 activity will be deleted. The 1 deal they're the main contact on will stay, with no main contact. This can't be undone.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Contacts table' })).toBeInTheDocument()
    expect(screen.getByText('Contact deleted')).toBeInTheDocument()
    expect(sent('DELETE')[0].path).toBe('/contacts/1')
  })
})

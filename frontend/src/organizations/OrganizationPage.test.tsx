import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Deal } from '@/deals/api'
import { fakeFetch, jsonResponse } from '@/test/render'
import type { OrganizationDetail } from './api'
import { OrganizationPage } from './OrganizationPage'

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
  organization: { id: 1, name: 'Acme Freight' },
  contact: null,
}

const ACME: OrganizationDetail = {
  id: 1,
  name: 'Acme Freight',
  website: 'acme.example',
  industry: null,
  notes: 'Ships on Tuesdays.',
  contacts: [
    {
      id: 7,
      name: 'Dana Whitfield',
      job_title: 'Operations lead',
      status: 'customer',
      email: null,
      phone: null,
      organization: { id: 1, name: 'Acme Freight' },
    },
    { id: 8, name: 'Sam Ortiz', job_title: null, status: 'lead', email: null, phone: null, organization: null },
  ],
  deals: [DEAL],
}

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({
    '/organizations/1': ACME,
    '/organizations': [{ ...ACME, contact_count: 2, open_deal_count: 1, open_value: 12500 }],
    '/contacts': [],
    '/meta': META,
    'PUT /organizations/1': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }),
    'POST /contacts': (body: unknown) => jsonResponse({ id: 9, ...(body as object) }, 201),
    'POST /deals': (body: unknown) => jsonResponse({ id: 6, ...(body as object) }, 201),
    '/organizations/1/delete-impact': { contacts: 2, deals: 1 },
    'DELETE /organizations/1': () => new Response(null, { status: 204 }),
    ...routes,
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

function renderPage(path = '/organizations/1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TooltipProvider>
          <Routes>
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="/organizations" element={<h1>Organizations table</h1>} />
          </Routes>
        </TooltipProvider>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const sent = (method: string) => calls.filter((call) => call.method === method)

async function openPage(path?: string) {
  const user = renderPage(path)
  await screen.findByRole('heading', { name: 'Acme Freight', level: 1 })
  return user
}

describe('OrganizationPage', () => {
  it('shows the organization’s details, with None for what it doesn’t have', async () => {
    backend()
    await openPage()
    expect(screen.getByRole('link', { name: 'acme.example' })).toHaveAttribute('href', 'https://acme.example')
    expect(screen.getByText('Ships on Tuesdays.')).toBeInTheDocument()
    expect(screen.getByText('None')).toBeInTheDocument()
  })

  it('lists its contacts with job title and status, and its deals', async () => {
    backend()
    await openPage()
    const contacts = screen.getByRole('region', { name: 'Contacts' })
    expect(within(contacts).getByRole('link', { name: 'Dana Whitfield' })).toHaveAttribute('href', '/contacts/7')
    expect(within(contacts).getByText('Operations lead')).toBeInTheDocument()
    expect(within(contacts).getByText('Customer')).toBeInTheDocument()
    expect(within(contacts).getByRole('link', { name: 'Sam Ortiz' })).toBeInTheDocument()
    const deals = screen.getByRole('region', { name: 'Deals' })
    expect(within(deals).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/5')
    expect(within(deals).getByText('$12,500')).toBeInTheDocument()
  })

  it('says when it has no contacts or deals yet', async () => {
    backend({ '/organizations/1': { ...ACME, website: null, notes: null, contacts: [], deals: [] } })
    await openPage()
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  it('says an organization that doesn’t exist may have been deleted', async () => {
    backend({ '/organizations/1': undefined })
    renderPage()
    expect(
      await screen.findByRole('heading', { name: "This organization doesn't exist. It may have been deleted." }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to organizations' })).toHaveAttribute('href', '/organizations')
  })

  it('says the same for an address that isn’t an organization id', async () => {
    backend()
    renderPage('/organizations/abc')
    expect(
      screen.getByRole('heading', { name: "This organization doesn't exist. It may have been deleted." }),
    ).toBeInTheDocument()
  })

  it('edits the organization', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const form = await screen.findByRole('dialog', { name: 'Edit organization' })
    const industry = within(form).getByLabelText('Industry')
    await user.type(industry, 'Logistics')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0].body).toMatchObject({ name: 'Acme Freight', industry: 'Logistics' })
  })

  it('adds a contact with this organization already chosen', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    const form = await screen.findByRole('dialog', { name: 'New contact' })
    await waitFor(() =>
      expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveTextContent('Acme Freight'),
    )
    await user.type(within(form).getByLabelText(/Name/), 'Lee Park')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('POST')).toHaveLength(1))
    expect(sent('POST')[0]).toMatchObject({ path: '/contacts', body: { name: 'Lee Park', organization_id: 1 } })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('adds a deal with this organization already chosen', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const form = await screen.findByRole('dialog', { name: 'New deal' })
    await user.type(within(form).getByRole('textbox', { name: /Name/ }), 'Fleet tracking')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('POST')).toHaveLength(1))
    expect(sent('POST')[0]).toMatchObject({ path: '/deals', body: { name: 'Fleet tracking', organization_id: 1 } })
  })

  it('closes an add form on Cancel without saving', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    const form = await screen.findByRole('dialog', { name: 'New contact' })
    await user.click(within(form).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent('POST')).toHaveLength(0)
  })

  it('deletes the organization and goes back to the table', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' })
    await within(dialog).findByText(/Its 2 contacts and 1 deal will stay/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Organizations table' })).toBeInTheDocument()
    expect(screen.getByText('Organization deleted')).toBeInTheDocument()
    expect(sent('DELETE')[0].path).toBe('/organizations/1')
  })

  it('stays on the page and says so when the delete fails', async () => {
    backend({ 'DELETE /organizations/1': () => jsonResponse({ detail: 'Something went wrong.' }, 500) })
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' })
    await within(dialog).findByText(/will stay/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Couldn't delete the organization. Try again.")).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Organizations table' })).not.toBeInTheDocument()
    expect(screen.getByRole('alertdialog', { name: 'Delete Acme Freight?' })).toBeInTheDocument()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { fakeFetch, jsonResponse } from '@/test/render'
import type { OrganizationRow } from './api'
import { OrganizationsPage } from './OrganizationsPage'

const ACME: OrganizationRow = {
  id: 1,
  name: 'Acme Freight',
  website: 'acme.example',
  industry: 'Logistics',
  notes: null,
  contact_count: 3,
  open_deal_count: 2,
  open_value: 12500,
}
const BRIGHTWAVE: OrganizationRow = {
  id: 2,
  name: 'Brightwave',
  website: 'ftp://brightwave.example',
  industry: 'Retail',
  notes: 'Prefers email.',
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
}
const COASTAL: OrganizationRow = {
  id: 3,
  name: 'Coastal Supply',
  website: null,
  industry: null,
  notes: null,
  contact_count: 10,
  open_deal_count: 1,
  open_value: 900,
}

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({
    '/organizations': [ACME, BRIGHTWAVE, COASTAL],
    'POST /organizations': (body: unknown) => jsonResponse({ id: 3, ...(body as object) }, 201),
    'PUT /organizations/1': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }),
    '/organizations/1/delete-impact': { contacts: 3, deals: 2 },
    'DELETE /organizations/1': () => new Response(null, { status: 204 }),
    ...routes,
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/organizations']}>
        <TooltipProvider>
          <Routes>
            <Route path="/organizations" element={<OrganizationsPage />} />
            <Route path="/organizations/:id" element={<h1>Organization page</h1>} />
          </Routes>
        </TooltipProvider>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const sent = (method: string) => calls.filter((call) => call.method === method)

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

describe('OrganizationsPage', () => {
  it('lists the organizations with their counts and open pipeline', async () => {
    backend()
    renderPage()
    const acme = await screen.findByRole('row', { name: /Acme Freight/ })
    expect(screen.getByText('3 organizations')).toBeInTheDocument()
    for (const text of ['Logistics', 'acme.example', '3', '2', '$12,500']) {
      expect(within(acme).getByText(text)).toBeInTheDocument()
    }
  })

  it('links a website in a new tab, and shows one that isn’t http or https as text', async () => {
    backend()
    renderPage()
    const link = await screen.findByRole('link', { name: 'acme.example' })
    expect(link).toHaveAttribute('href', 'https://acme.example')
    expect(link).toHaveAttribute('target', '_blank')
    expect(screen.getByText('ftp://brightwave.example')).not.toHaveRole('link')
  })

  it('sorts numbers as numbers, and puts empty values last', async () => {
    backend()
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    const sortBy = async (heading: string) => {
      await user.click(screen.getByRole('button', { name: heading }))
      return names()
    }
    expect(await sortBy('Contacts')).toEqual(['Brightwave', 'Acme Freight', 'Coastal Supply'])
    expect(await sortBy('Open deals')).toEqual(['Brightwave', 'Coastal Supply', 'Acme Freight'])
    expect(await sortBy('Open pipeline')).toEqual(['Brightwave', 'Coastal Supply', 'Acme Freight'])
    expect(await sortBy('Industry')).toEqual(['Acme Freight', 'Brightwave', 'Coastal Supply'])
    expect(await sortBy('Website')).toEqual(['Acme Freight', 'Brightwave', 'Coastal Supply'])
    expect(await sortBy('Website')).toEqual(['Brightwave', 'Acme Freight', 'Coastal Supply'])
    expect(await sortBy('Name')).toEqual(['Acme Freight', 'Brightwave', 'Coastal Supply'])
  })

  it('searches any text shown, the open pipeline included', async () => {
    backend()
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    const search = screen.getByRole('searchbox', { name: 'Search organizations' })
    await user.type(search, 'retail')
    expect(names()).toEqual(['Brightwave'])
    await user.clear(search)
    await user.type(search, '$900')
    expect(names()).toEqual(['Coastal Supply'])
  })

  it('opens an organization’s page from its row', async () => {
    backend()
    const user = renderPage()
    await user.click(await screen.findByText('Retail'))
    expect(screen.getByRole('heading', { name: 'Organization page' })).toBeInTheDocument()
  })

  it('says when there are none yet, and offers to add one', async () => {
    backend({ '/organizations': [] })
    const user = renderPage()
    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
    const addButtons = screen.getAllByRole('button', { name: 'New organization' })
    await user.click(addButtons[addButtons.length - 1])
    expect(await screen.findByRole('dialog', { name: 'New organization' })).toBeInTheDocument()
  })

  it('adds an organization, suggesting the industries already in use', async () => {
    backend()
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const form = await screen.findByRole('dialog', { name: 'New organization' })
    const industry = within(form).getByLabelText('Industry')
    const suggestions = document.getElementById(industry.getAttribute('list')!)!
    expect([...suggestions.querySelectorAll('option')].map((option) => option.value)).toEqual(['Logistics', 'Retail'])

    await user.type(within(form).getByLabelText(/Name/), 'Coastal Supply')
    await user.type(industry, 'Logistics')
    await user.type(within(form).getByLabelText('Website'), 'coastal.example')
    await user.type(within(form).getByLabelText('Notes'), 'Met at the trade show.')
    await user.click(within(form).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(sent('POST')[0].body).toEqual({
      name: 'Coastal Supply',
      industry: 'Logistics',
      website: 'coastal.example',
      notes: 'Met at the trade show.',
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('asks for a name before saving', async () => {
    backend()
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const form = await screen.findByRole('dialog', { name: 'New organization' })
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await within(form).findByText('Enter a name.')).toBeInTheDocument()
    expect(sent('POST')).toHaveLength(0)
  })

  it('edits an organization, starting from what it has', async () => {
    backend()
    const user = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Edit Acme Freight' }))
    const form = await screen.findByRole('dialog', { name: 'Edit organization' })
    const name = within(form).getByLabelText(/Name/)
    expect(name).toHaveValue('Acme Freight')
    expect(within(form).getByLabelText('Website')).toHaveValue('acme.example')
    await user.clear(name)
    await user.type(name, 'Acme Freight Co')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0]).toMatchObject({
      path: '/organizations/1',
      body: { name: 'Acme Freight Co', website: 'acme.example', industry: 'Logistics', notes: '' },
    })
  })

  it('shows the backend’s error under its field', async () => {
    backend({
      'POST /organizations': () =>
        jsonResponse({ detail: 'Check the highlighted fields.', fields: { website: 'Enter a valid website.' } }, 422),
    })
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const form = await screen.findByRole('dialog', { name: 'New organization' })
    await user.type(within(form).getByLabelText(/Name/), 'Coastal Supply')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await within(form).findByText('Enter a valid website.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Website')).toHaveAttribute('aria-invalid', 'true')
  })

  it('says so when a save fails, and keeps the form open', async () => {
    backend({ 'POST /organizations': () => jsonResponse({ detail: 'Something went wrong.' }, 500) })
    const user = renderPage()
    await screen.findByRole('row', { name: /Acme Freight/ })
    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const form = await screen.findByRole('dialog', { name: 'New organization' })
    await user.type(within(form).getByLabelText(/Name/), 'Coastal Supply')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("Couldn't save the organization. Try again.")).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'New organization' })).toBeInTheDocument()
  })

  it('deletes an organization after saying what happens to its records', async () => {
    backend()
    const user = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete Acme Freight' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' })
    expect(
      await within(dialog).findByText(
        "Its 3 contacts and 2 deals will stay, with no organization. This can't be undone.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
    expect(sent('DELETE')[0].path).toBe('/organizations/1')
  })

  it('keeps the organization when the delete is cancelled', async () => {
    backend()
    const user = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete Acme Freight' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(sent('DELETE')).toHaveLength(0)
  })
})

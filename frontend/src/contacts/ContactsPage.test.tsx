import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { fakeFetch, jsonResponse } from '@/test/render'
import type { ContactRow } from './api'
import { ContactsPage } from './ContactsPage'

const DANA: ContactRow = {
  id: 1,
  name: 'Dana Whitfield',
  email: 'dana@acme.example',
  phone: '555-0100',
  job_title: 'Operations lead',
  status: 'customer',
  organization: { id: 10, name: 'Acme Freight' },
  last_activity: '2026-11-20T10:30:00',
}
const SAM: ContactRow = {
  id: 2,
  name: 'Sam Ortiz',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: null,
  last_activity: null,
}
const LEE: ContactRow = { ...SAM, id: 3, name: 'Lee Park', status: 'qualified' }

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({
    '/contacts': [DANA, SAM, LEE],
    '/organizations': [{ id: 10, name: 'Acme Freight', industry: 'Logistics', website: null, notes: null }],
    'POST /contacts': (body: unknown) => jsonResponse({ id: 4, ...(body as object) }, 201),
    'PUT /contacts/1': (body: unknown) => jsonResponse({ id: 1, ...(body as object) }),
    '/contacts/2/delete-impact': { activities: 0, deals: 0 },
    'DELETE /contacts/2': () => new Response(null, { status: 204 }),
    ...routes,
  })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

beforeAll(() => {
  // jsdom doesn't scroll, and the organization picker scrolls the highlighted item into view.
  Element.prototype.scrollIntoView ??= () => {}
})
afterEach(() => vi.unstubAllGlobals())

function Address() {
  const location = useLocation()
  return <output aria-label="Address">{location.pathname + location.search}</output>
}

function renderPage(path = '/contacts') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TooltipProvider>
          <Routes>
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/:id" element={<h1>Contact page</h1>} />
          </Routes>
          <Address />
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

async function openPage(path?: string) {
  const user = renderPage(path)
  await screen.findByRole('row', { name: /Sam Ortiz/ })
  return user
}

async function openNewContactForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'New contact' }))
  return screen.findByRole('dialog', { name: 'New contact' })
}

describe('the contacts table', () => {
  it('lists contacts with their organization, email, phone, status and last activity', async () => {
    backend()
    await openPage()
    expect(screen.getByText('3 contacts')).toBeInTheDocument()
    const dana = screen.getByRole('row', { name: /Dana Whitfield/ })
    expect(within(dana).getByRole('link', { name: 'Acme Freight' })).toHaveAttribute('href', '/organizations/10')
    expect(within(dana).getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute(
      'href',
      'mailto:dana@acme.example',
    )
    for (const text of ['Operations lead', '555-0100', 'Customer', 'Nov 20, 2026']) {
      expect(within(dana).getByText(text)).toBeInTheDocument()
    }
  })

  it('opens a contact’s page from its row', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByText('Operations lead'))
    expect(screen.getByRole('heading', { name: 'Contact page' })).toBeInTheDocument()
  })

  it('searches any text shown, the status included', async () => {
    backend()
    const user = await openPage()
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'qualified')
    expect(names()).toEqual(['Lee Park'])
  })
})

describe('sorting the contacts table', () => {
  it('sorts status in its own order, and puts empty values last', async () => {
    backend()
    const user = await openPage()
    const sortBy = async (heading: string) => {
      await user.click(screen.getByRole('button', { name: heading }))
      return names()
    }
    expect(await sortBy('Status')).toEqual(['Sam Ortiz', 'Lee Park', 'Dana Whitfield'])
    expect(await sortBy('Name')).toEqual(['Dana Whitfield', 'Lee Park', 'Sam Ortiz'])
    for (const heading of ['Organization', 'Job title', 'Email', 'Phone', 'Last activity']) {
      expect((await sortBy(heading))[0]).toBe('Dana Whitfield')
    }
  })
})

describe('an empty contacts table', () => {
  it('says there are none yet, and offers to add one', async () => {
    backend({ '/contacts': [] })
    const user = renderPage()
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
    const addButtons = screen.getAllByRole('button', { name: 'New contact' })
    await user.click(addButtons[addButtons.length - 1])
    expect(await screen.findByRole('dialog', { name: 'New contact' })).toBeInTheDocument()
  })
})

describe('the status tabs', () => {
  it('count each status, and filter the table, keeping the choice in the address', async () => {
    backend()
    const user = await openPage()
    const tabs = screen.getByRole('group', { name: 'Filter by status' })
    const all = within(tabs).getByRole('button', { name: /^All/ })
    expect(all).toHaveAttribute('aria-pressed', 'true')
    expect(all).toHaveTextContent(/All\s*3/)
    expect(within(tabs).getByRole('button', { name: /^Leads/ })).toHaveTextContent(/Leads\s*1/)
    expect(within(tabs).getByRole('button', { name: /^Qualified/ })).toHaveTextContent(/Qualified\s*1/)

    await user.click(within(tabs).getByRole('button', { name: /^Customers/ }))
    expect(names()).toEqual(['Dana Whitfield'])
    expect(screen.getByRole('status', { name: 'Address' })).toHaveTextContent('/contacts?status=customer')

    await user.click(screen.getByRole('button', { name: /^All/ }))
    expect(names()).toHaveLength(3)
    expect(screen.getByRole('status', { name: 'Address' })).toHaveTextContent(/^\/contacts$/)
  })

  it('start from the status in the address, so a refresh keeps it', async () => {
    backend()
    renderPage('/contacts?status=qualified')
    await screen.findByRole('row', { name: /Lee Park/ })
    expect(names()).toEqual(['Lee Park'])
    expect(screen.getByRole('button', { name: /^Qualified/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('show every contact for a status the address doesn’t know', async () => {
    backend()
    await openPage('/contacts?status=nonsense')
    expect(names()).toHaveLength(3)
  })
})

describe('adding a contact', () => {
  it('saves the contact with the fields filled in', async () => {
    backend()
    const user = await openPage()
    const form = await openNewContactForm(user)
    expect(within(form).getByRole('radio', { name: 'Lead' })).toBeChecked()
    await user.type(within(form).getByLabelText(/Name/), 'Riley Chen')
    await user.click(within(form).getByRole('radio', { name: 'Qualified' }))
    await user.click(within(form).getByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: /Acme Freight/ }))
    await user.type(within(form).getByLabelText('Job title'), 'Buyer')
    await user.type(within(form).getByLabelText('Email'), 'riley@acme.example')
    await user.type(within(form).getByLabelText('Phone'), '555-0199')
    await user.click(within(form).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(sent('POST')[0]).toMatchObject({
      path: '/contacts',
      body: {
        name: 'Riley Chen',
        status: 'qualified',
        organization_id: 10,
        job_title: 'Buyer',
        email: 'riley@acme.example',
        phone: '555-0199',
      },
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('starts with the chosen tab’s status', async () => {
    backend()
    const user = renderPage('/contacts?status=customer')
    await screen.findByRole('row', { name: /Dana Whitfield/ })
    const form = await openNewContactForm(user)
    expect(within(form).getByRole('radio', { name: 'Customer' })).toBeChecked()
  })

  it('asks for a name and a valid email before saving', async () => {
    backend()
    const user = await openPage()
    const form = await openNewContactForm(user)
    await user.type(within(form).getByLabelText('Email'), 'not an email')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await within(form).findByText('Enter a name.')).toBeInTheDocument()
    expect(within(form).getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(sent('POST')).toHaveLength(0)
  })

  it('keeps a status chosen when its button is pressed again', async () => {
    backend()
    const user = await openPage()
    const form = await openNewContactForm(user)
    await user.click(within(form).getByRole('radio', { name: 'Lead' }))
    expect(within(form).getByRole('radio', { name: 'Lead' })).toBeChecked()
  })

  it('shows the backend’s error under its field', async () => {
    backend({
      'POST /contacts': () =>
        jsonResponse(
          {
            detail: 'Check the highlighted fields.',
            fields: { organization_id: 'This organization doesn’t exist. It may have been deleted.' },
          },
          422,
        ),
    })
    const user = await openPage()
    const form = await openNewContactForm(user)
    await user.type(within(form).getByLabelText(/Name/), 'Riley Chen')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(
      await within(form).findByText('This organization doesn’t exist. It may have been deleted.'),
    ).toBeInTheDocument()
    expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('says so when a save fails', async () => {
    backend({ 'POST /contacts': () => jsonResponse({ detail: 'Something went wrong.' }, 500) })
    const user = await openPage()
    const form = await openNewContactForm(user)
    await user.type(within(form).getByLabelText(/Name/), 'Riley Chen')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("Couldn't save the contact. Try again.")).toBeInTheDocument()
  })

  it('asks before throwing away what was typed', async () => {
    backend()
    const user = await openPage()
    const form = await openNewContactForm(user)
    await user.type(within(form).getByLabelText(/Name/), 'Riley')
    await user.click(within(form).getByRole('button', { name: 'Cancel' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    await user.click(within(confirm).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent('POST')).toHaveLength(0)
  })
})

describe('editing a contact', () => {
  it('starts from what the contact has and saves the change', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Edit Dana Whitfield' }))
    const form = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(within(form).getByLabelText(/Name/)).toHaveValue('Dana Whitfield')
    expect(within(form).getByLabelText('Email')).toHaveValue('dana@acme.example')
    expect(within(form).getByRole('radio', { name: 'Customer' })).toBeChecked()
    await waitFor(() =>
      expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveTextContent('Acme Freight'),
    )
    const job = within(form).getByLabelText('Job title')
    await user.clear(job)
    await user.type(job, 'Head of operations')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    expect(sent('PUT')[0]).toMatchObject({
      path: '/contacts/1',
      body: { name: 'Dana Whitfield', job_title: 'Head of operations', organization_id: 10, status: 'customer' },
    })
  })

  it('starts a contact with no organization or details as blank', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Edit Sam Ortiz' }))
    const form = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveTextContent('No organization')
    expect(within(form).getByLabelText('Email')).toHaveValue('')
    expect(within(form).getByRole('radio', { name: 'Lead' })).toBeChecked()
  })
})

describe('deleting a contact', () => {
  it('asks first, then deletes', async () => {
    backend()
    const user = await openPage()
    await user.click(screen.getByRole('button', { name: 'Delete Sam Ortiz' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Sam Ortiz?' })
    await within(dialog).findByText("Nothing else is linked to it. This can't be undone.")
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument()
    expect(sent('DELETE')[0].path).toBe('/contacts/2')
  })
})

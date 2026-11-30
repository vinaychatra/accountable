import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useParams } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import type { Deal } from './api'
import { DealsPage } from './DealsPage'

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
const MIGRATION: Deal = {
  id: 2,
  name: 'Data migration',
  stage: 'negotiation',
  value: 40000,
  probability: 75,
  expected: 30000,
  close_date: '2026-11-01',
  is_late: true,
  position: 1,
  organization: null,
  contact: null,
}
const LICENCE: Deal = {
  id: 3,
  name: 'Annual licence',
  stage: 'won',
  value: 8000,
  probability: 100,
  expected: 8000,
  close_date: '2026-11-17',
  is_late: false,
  position: 1,
  organization: { id: 4, name: 'Northwind Health' },
  contact: { id: 6, name: 'Ana Ruiz' },
}

function backend(deals: Deal[], routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({ '/deals': deals, '/meta': META, '/organizations': [], '/contacts': [], ...routes })
  vi.stubGlobal('fetch', fake.fetchMock)
  return fake.calls
}

function DealOpened() {
  return <p>Page of deal {useParams().id}</p>
}

function renderPage() {
  renderWithApp(
    <>
      <Routes>
        <Route path="/" element={<DealsPage />} />
        <Route path="/deals/:id" element={<DealOpened />} />
      </Routes>
      <Toaster />
    </>,
  )
}

const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr')!
const dealNamesInOrder = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('link')[0].textContent)

afterEach(() => vi.unstubAllGlobals())

describe('DealsPage', () => {
  it('lists every deal with its figures, and says how many are open', async () => {
    backend([WEBSITE, MIGRATION, LICENCE])
    renderPage()
    expect(await screen.findByText('3 deals, 2 open')).toBeInTheDocument()
    const website = within(rowOf('Website rebuild'))
    for (const text of ['Harbour Freight', 'Jo Baker', 'Proposal', '$12,500', '50%', '$6,250', 'Dec 20, 2026']) {
      expect(website.getByText(text)).toBeInTheDocument()
    }
    expect(website.queryByText('Late')).not.toBeInTheDocument()
    expect(within(rowOf('Data migration')).getByText('Late')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Harbour Freight' })).toHaveAttribute('href', '/organizations/3')
    expect(screen.getByRole('link', { name: 'Jo Baker' })).toHaveAttribute('href', '/contacts/5')
    expect(document.title).toBe('Deals · Accountable')
  })

  it('finds deals by any text shown in their row', async () => {
    backend([WEBSITE, MIGRATION, LICENCE])
    const user = userEvent.setup()
    renderPage()
    const search = await screen.findByRole('searchbox', { name: 'Search deals' })
    await user.type(search, 'late')
    expect(dealNamesInOrder()).toEqual(['Data migration'])
    await user.clear(search)
    await user.type(search, 'northwind')
    expect(dealNamesInOrder()).toEqual(['Annual licence'])
    await user.clear(search)
    await user.type(search, 'acme')
    expect(screen.getByText("No deals match 'acme'")).toBeInTheDocument()
  })

  it.each([
    ['Name', 'Annual licence'],
    ['Organization', 'Website rebuild'],
    ['Main contact', 'Annual licence'],
    ['Stage', 'Website rebuild'],
    ['Value', 'Annual licence'],
    ['Probability', 'Website rebuild'],
    ['Expected revenue', 'Website rebuild'],
    ['Close date', 'Data migration'],
  ])('sorts by %s', async (header, first) => {
    backend([MIGRATION, LICENCE, WEBSITE])
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: header }))
    expect(dealNamesInOrder()[0]).toBe(first)
  })

  it("opens a deal's page when its row is clicked", async () => {
    backend([WEBSITE])
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByText('$6,250'))
    expect(screen.getByText('Page of deal 1')).toBeInTheDocument()
  })

  it('edits a deal in the deal form', async () => {
    backend([WEBSITE])
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Edit Website rebuild' }))
    expect(await screen.findByRole('heading', { name: 'Edit deal' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Website rebuild')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Edit deal' })).not.toBeInTheDocument())
  })

  it('puts deals with no close date last when sorting by close date', async () => {
    backend([{ ...MIGRATION, close_date: null, is_late: false }, LICENCE, WEBSITE])
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Close date' }))
    expect(dealNamesInOrder()).toEqual(['Annual licence', 'Website rebuild', 'Data migration'])
  })

  it('deletes a deal after saying what goes with it', async () => {
    const calls = backend([WEBSITE], {
      '/deals/1/delete-impact': { activities: 6 },
      'DELETE /deals/1': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete Website rebuild' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Website rebuild?' })
    expect(
      await within(dialog).findByText("Its 6 timeline entries will be deleted. This can't be undone."),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    expect(calls).toContainEqual({ method: 'DELETE', path: '/deals/1', body: undefined })
  })

  it('offers a new deal when there are none yet', async () => {
    backend([])
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
    expect(screen.getByText('0 deals, 0 open')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('heading', { name: 'New deal' })).toBeInTheDocument()
  })

  it('says so when deleting fails, and keeps the deal', async () => {
    backend([WEBSITE], {
      '/deals/1/delete-impact': { activities: 0 },
      'DELETE /deals/1': () => jsonResponse({ detail: 'Something went wrong.' }, 400),
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete Website rebuild' }))
    const dialog = await screen.findByRole('alertdialog')
    await within(dialog).findByText(/Nothing else is linked to it/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText('Website rebuild')).toBeInTheDocument()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TimelineEntry } from '@/activities/api'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { fakeFetch, jsonResponse } from '@/test/render'
import type { DealDetail } from './api'
import { DealPage } from './DealPage'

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
  activity_types: [
    { key: 'note', label: 'Note' },
    { key: 'call', label: 'Call' },
    { key: 'email', label: 'Email' },
  ],
}

const MOVED: TimelineEntry = {
  id: 40,
  type: 'stage_change',
  description: 'Moved from Qualified to Proposal',
  occurred_at: '2026-11-20T09:30:00',
  follow_up_date: null,
  follow_up_done: false,
  follow_up_state: null,
  from_stage: 'qualified',
  to_stage: 'proposal',
  on: { kind: 'deal', id: 1, name: 'Website rebuild' },
}

const WEBSITE: DealDetail = {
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
  timeline: [MOVED],
}

function backend(routes: Record<string, unknown>) {
  const fake = fakeFetch({ '/meta': META, '/organizations': [], '/contacts': [], ...routes })
  vi.stubGlobal('fetch', fake.fetchMock)
  return fake.calls
}

/** The deal page at an address, with the deals table to leave for. */
function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TooltipProvider>
          <Routes>
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="/deals" element={<p>The deals table</p>} />
          </Routes>
          <Toaster />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** The value shown beside a detail's label in the record header. */
const detail = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement

afterEach(() => vi.unstubAllGlobals())

describe('DealPage', () => {
  it('shows the deal’s figures, links and timeline', async () => {
    backend({ '/deals/1': WEBSITE })
    renderAt('/deals/1')
    expect(await screen.findByRole('heading', { name: 'Website rebuild', level: 1 })).toBeInTheDocument()
    expect(document.title).toBe('Website rebuild · Accountable')
    expect(detail('Value')).toHaveTextContent('$12,500')
    expect(detail('Probability of close')).toHaveTextContent('50%')
    expect(detail('Expected revenue')).toHaveTextContent('$6,250')
    expect(detail('Expected close')).toHaveTextContent('Dec 20, 2026')
    expect(within(detail('Organization')).getByRole('link', { name: 'Harbour Freight' })).toHaveAttribute(
      'href',
      '/organizations/3',
    )
    expect(within(detail('Main contact')).getByRole('link', { name: 'Jo Baker' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
    const timeline = screen.getByRole('region', { name: 'Timeline' })
    expect(within(timeline).getByText(/Moved from/)).toBeInTheDocument()
  })

  it('labels a won deal’s date "Closed", and shows None for missing links', async () => {
    backend({
      '/deals/2': {
        ...WEBSITE,
        id: 2,
        stage: 'won',
        probability: 100,
        expected: 12500,
        close_date: '2026-11-17',
        organization: null,
        contact: null,
        timeline: [],
      },
    })
    renderAt('/deals/2')
    expect(await screen.findByText('Closed', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.queryByText('Expected close')).not.toBeInTheDocument()
    expect(detail('Closed')).toHaveTextContent('Nov 17, 2026')
    expect(detail('Organization')).toHaveTextContent('None')
    expect(detail('Main contact')).toHaveTextContent('None')
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('marks a late deal', async () => {
    backend({ '/deals/1': { ...WEBSITE, close_date: '2026-10-01', is_late: true } })
    renderAt('/deals/1')
    expect(await screen.findByText('Late')).toBeInTheDocument()
    expect(detail('Expected close')).toHaveTextContent('Oct 1, 2026')
  })

  it('shows None when an open deal has no close date', async () => {
    backend({ '/deals/1': { ...WEBSITE, close_date: null } })
    renderAt('/deals/1')
    await screen.findByRole('heading', { name: 'Website rebuild', level: 1 })
    expect(detail('Expected close')).toHaveTextContent('None')
  })

  it('says a deleted deal doesn’t exist, with a link to the deals', async () => {
    backend({ '/deals/9': () => jsonResponse({ detail: "This deal doesn't exist. It may have been deleted." }, 404) })
    renderAt('/deals/9')
    expect(await screen.findByText("This deal doesn't exist. It may have been deleted.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to deals' })).toHaveAttribute('href', '/deals')
  })

  it('says an address that isn’t a deal doesn’t exist', () => {
    backend({})
    renderAt('/deals/not-a-number')
    expect(screen.getByText("This deal doesn't exist. It may have been deleted.")).toBeInTheDocument()
  })

  it('opens the deal form with the deal filled in', async () => {
    backend({ '/deals/1': WEBSITE })
    const user = userEvent.setup()
    renderAt('/deals/1')
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('heading', { name: 'Edit deal' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Website rebuild')
  })

  it('deletes the deal and goes back to the deals table', async () => {
    const calls = backend({
      '/deals/1': WEBSITE,
      '/deals/1/delete-impact': { activities: 1 },
      'DELETE /deals/1': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/deals/1')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Website rebuild?' })
    await within(dialog).findByText(/Its 1 timeline entry will be deleted/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('The deals table')).toBeInTheDocument()
    expect(screen.getByText('Deal deleted')).toBeInTheDocument()
    expect(calls).toContainEqual({ method: 'DELETE', path: '/deals/1', body: undefined })
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch } from '@/test/render'
import { router } from './App'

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

beforeEach(() => {
  const { fetchMock } = fakeFetch({ '/health': { ok: true }, '/meta': META, '/organizations': [], '/contacts': [] })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

async function renderAppAt(path: string) {
  await router.navigate(path)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('App', () => {
  it('shows the top bar above every page, and Not found for an unknown address', async () => {
    await renderAppAt('/no-such-page')
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "This page doesn't exist." })).toBeInTheDocument()
  })

  it('goes to a section from the top bar', async () => {
    const user = userEvent.setup()
    await renderAppAt('/no-such-page')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    await user.click(within(nav).getByRole('link', { name: 'Organizations' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument()
  })

  it('opens a new deal form from the top bar on any page, and closes it', async () => {
    const user = userEvent.setup()
    await renderAppAt('/no-such-page')
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    const form = await screen.findByRole('dialog', { name: 'New deal' })
    expect(within(form).getByRole('textbox', { name: /Name/ })).toHaveValue('')

    await user.click(within(form).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

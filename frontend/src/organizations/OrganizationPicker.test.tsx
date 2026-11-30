import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, renderWithApp } from '@/test/render'
import { OrganizationPicker } from './OrganizationPicker'

const ORGANIZATIONS = [
  { id: 1, name: 'Acme Freight', industry: 'Logistics', website: null, notes: null },
  { id: 2, name: 'Acme Freight', industry: 'Retail', website: null, notes: null },
  { id: 3, name: 'Brightwave', industry: null, website: null, notes: null },
]

beforeAll(() => {
  // jsdom doesn't scroll, and the searchable list scrolls the highlighted item into view.
  Element.prototype.scrollIntoView ??= () => {}
})

beforeEach(() => vi.stubGlobal('fetch', fakeFetch({ '/organizations': ORGANIZATIONS }).fetchMock))
afterEach(() => vi.unstubAllGlobals())

function renderPicker(value: number | null = null) {
  const onChange = vi.fn()
  renderWithApp(
    <>
      <label htmlFor="org">Organization</label>
      <OrganizationPicker id="org" value={value} onChange={onChange} />
    </>,
  )
  return onChange
}

describe('OrganizationPicker', () => {
  it('shows "No organization" when none is chosen', () => {
    renderPicker()
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent('No organization')
  })

  it('shows the chosen organization by name', async () => {
    renderPicker(3)
    const picker = screen.getByRole('combobox', { name: 'Organization' })
    await waitFor(() => expect(picker).toHaveTextContent('Brightwave'))
  })

  it('lists every organization with its industry, to tell apart the same name', async () => {
    const user = userEvent.setup()
    renderPicker()
    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    expect(await screen.findByRole('option', { name: /Logistics/ })).toHaveTextContent('Acme Freight')
    expect(screen.getByRole('option', { name: /Retail/ })).toHaveTextContent('Acme Freight')
    expect(screen.getByRole('option', { name: 'Brightwave' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'No organization' })).toBeInTheDocument()
  })

  it('searches, and says when nothing matches', async () => {
    const user = userEvent.setup()
    renderPicker()
    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    await screen.findByRole('option', { name: 'Brightwave' })
    const search = screen.getByPlaceholderText('Search organizations')
    await user.type(search, 'retail')
    expect(screen.getByRole('option', { name: /Retail/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Brightwave' })).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'zeta')
    expect(screen.getByText('No organizations match.')).toBeInTheDocument()
  })

  it('gives the chosen organization and closes', async () => {
    const user = userEvent.setup()
    const onChange = renderPicker()
    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'Brightwave' }))
    expect(onChange).toHaveBeenCalledWith(3)
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('can clear the organization with "No organization"', async () => {
    const user = userEvent.setup()
    const onChange = renderPicker(1)
    await user.click(await screen.findByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'No organization' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })
})

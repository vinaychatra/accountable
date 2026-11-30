import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, renderWithApp } from '@/test/render'
import type { ContactRow } from './api'
import { ContactPicker } from './ContactPicker'

function contact(id: number, name: string, organization: { id: number; name: string } | null): ContactRow {
  return { id, name, organization, email: null, phone: null, job_title: null, status: 'lead', last_activity: null }
}

const CONTACTS = [
  contact(1, 'Dana Whitfield', { id: 10, name: 'Acme Freight' }),
  contact(2, 'Sam Ortiz', { id: 20, name: 'Brightwave' }),
  contact(3, 'Dana Whitfield', { id: 20, name: 'Brightwave' }),
  contact(4, 'Lee Park', null),
]

beforeAll(() => {
  // jsdom doesn't scroll, and the searchable list scrolls the highlighted item into view.
  Element.prototype.scrollIntoView ??= () => {}
})

beforeEach(() => vi.stubGlobal('fetch', fakeFetch({ '/contacts': CONTACTS }).fetchMock))
afterEach(() => vi.unstubAllGlobals())

function renderPicker({
  value = null,
  organizationId = null,
}: {
  value?: number | null
  organizationId?: number | null
}) {
  const onChange = vi.fn()
  renderWithApp(
    <>
      <label htmlFor="contact">Main contact</label>
      <ContactPicker id="contact" value={value} onChange={onChange} organizationId={organizationId} />
    </>,
  )
  return onChange
}

async function openPicker() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  await screen.findByRole('option', { name: /Lee Park/ })
  return user
}

const optionNames = (container: HTMLElement) =>
  within(container)
    .getAllByRole('option')
    .map((option) => option.textContent)

describe('ContactPicker', () => {
  it('shows "No main contact" when none is chosen', () => {
    renderPicker({})
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('No main contact')
  })

  it('shows the chosen contact by name', async () => {
    renderPicker({ value: 2 })
    const picker = screen.getByRole('combobox', { name: 'Main contact' })
    await waitFor(() => expect(picker).toHaveTextContent('Sam Ortiz'))
  })

  it('lists every contact with their organization, to tell apart the same name', async () => {
    renderPicker({})
    await openPicker()
    expect(optionNames(document.body)).toEqual([
      'No main contact',
      'Dana WhitfieldAcme Freight',
      'Sam OrtizBrightwave',
      'Dana WhitfieldBrightwave',
      'Lee Park',
    ])
  })

  it('lists the organization’s contacts first, then the others', async () => {
    renderPicker({ organizationId: 20 })
    await openPicker()
    const here = screen.getByRole('group', { name: 'At this organization' })
    const others = screen.getByRole('group', { name: 'Other contacts' })
    expect(optionNames(here)).toEqual(['Sam OrtizBrightwave', 'Dana WhitfieldBrightwave'])
    expect(optionNames(others)).toEqual(['Dana WhitfieldAcme Freight', 'Lee Park'])
  })

  it('lists everyone together when the organization has no contacts', async () => {
    renderPicker({ organizationId: 99 })
    await openPicker()
    expect(screen.queryByRole('group', { name: 'At this organization' })).not.toBeInTheDocument()
    expect(optionNames(document.body)).toHaveLength(5)
  })

  it('searches by name or organization, and says when nothing matches', async () => {
    renderPicker({})
    const user = await openPicker()
    const search = screen.getByPlaceholderText('Search contacts')
    await user.type(search, 'acme')
    expect(optionNames(document.body)).toEqual(['Dana WhitfieldAcme Freight'])
    await user.clear(search)
    await user.type(search, 'zeta')
    expect(screen.getByText('No contacts match.')).toBeInTheDocument()
  })

  it('gives the chosen contact and closes', async () => {
    const onChange = renderPicker({})
    const user = await openPicker()
    await user.click(screen.getByRole('option', { name: /Sam Ortiz/ }))
    expect(onChange).toHaveBeenCalledWith(CONTACTS[1])
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('can clear the main contact with "No main contact"', async () => {
    const onChange = renderPicker({ value: 1 })
    const user = await openPicker()
    await user.click(screen.getByRole('option', { name: 'No main contact' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })
})

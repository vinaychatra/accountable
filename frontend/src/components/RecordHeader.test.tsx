import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Detail, RecordHeader } from './RecordHeader'

function renderHeader() {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(
    <RecordHeader
      title="Acme Freight"
      kind="Organization"
      badges={<span>Customer</span>}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      <Detail label="Industry">Logistics</Detail>
      <Detail label="Website">{null}</Detail>
      <Detail label="Notes" wide>
        {''}
      </Detail>
    </RecordHeader>,
  )
  return { onEdit, onDelete }
}

describe('RecordHeader', () => {
  it('names the record and its kind, and names the tab after it', () => {
    renderHeader()
    expect(screen.getByRole('heading', { level: 1, name: 'Acme Freight' })).toBeInTheDocument()
    expect(screen.getByText('Organization')).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
    expect(document.title).toBe('Acme Freight · Accountable')
  })

  it('offers Edit and Delete', async () => {
    const user = userEvent.setup()
    const { onEdit, onDelete } = renderHeader()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('lists each detail under its label, with None for an empty one', () => {
    renderHeader()
    const terms = screen.getAllByRole('term').map((term) => term.textContent)
    const definitions = screen.getAllByRole('definition').map((definition) => definition.textContent)
    expect(terms).toEqual(['Industry', 'Website', 'Notes'])
    expect(definitions).toEqual(['Logistics', 'None', 'None'])
  })
})

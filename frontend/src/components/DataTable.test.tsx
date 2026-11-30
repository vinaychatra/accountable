import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { STAGE_ORDER, type StageKey } from '@/lib/stages'
import { renderWithApp } from '@/test/render'
import { type Column, compareValues, DataTable, matchesSearch } from './DataTable'

type Row = { id: number; name: string; value: number; stage: StageKey; closes?: string; org?: string }

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name },
  { id: 'org', header: 'Organization', cell: (r) => r.org, sortValue: (r) => r.org },
  { id: 'stage', header: 'Stage', cell: (r) => r.stage, sortValue: (r) => STAGE_ORDER.indexOf(r.stage) },
  { id: 'value', header: 'Value', numeric: true, cell: (r) => `$${r.value}`, sortValue: (r) => r.value },
  { id: 'closes', header: 'Close date', cell: (r) => r.closes, sortValue: (r) => r.closes },
]

const ROWS: Row[] = [
  { id: 1, name: 'alpha', value: 900, stage: 'won', closes: '2026-12-01', org: 'Acme' },
  { id: 2, name: 'Bravo', value: 10000, stage: 'new', org: 'Brightwave' },
  { id: 3, name: 'charlie', value: 25, stage: 'proposal', closes: '2026-01-15' },
]

function renderTable(rows: Row[] = ROWS) {
  const props = {
    rows,
    columns,
    searchText: (r: Row) => [r.name, r.org, `$${r.value}`].join(' '),
    rowKey: (r: Row) => r.id,
    rowName: (r: Row) => r.name,
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    noun: 'deal',
    nounPlural: 'deals',
    onAdd: vi.fn(),
    addLabel: 'New deal',
  }
  renderWithApp(<DataTable {...props} />)
  return props
}

const manyRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Deal ${i + 1}`, value: i, stage: 'new' as const }))

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

describe('compareValues and matchesSearch', () => {
  it('sorts text ignoring case and numbers as numbers', () => {
    expect(['b', 'C', 'a'].sort(compareValues)).toEqual(['a', 'b', 'C'])
    expect([10, 9, 100].sort(compareValues)).toEqual([9, 10, 100])
  })
  it('searches ignoring case', () => {
    expect(matchesSearch('Acme Freight $12,500', 'acme')).toBe(true)
    expect(matchesSearch('Acme Freight $12,500', '12,5')).toBe(true)
    expect(matchesSearch('Acme Freight', 'zeta')).toBe(false)
  })
})

describe('DataTable', () => {
  it('starts in the order given, and cycles ascending, descending and back with the arrow', async () => {
    const user = userEvent.setup()
    renderTable()
    expect(names()).toEqual(['alpha', 'Bravo', 'charlie'])
    const heading = screen.getByRole('button', { name: 'Value' })
    await user.click(heading)
    expect(names()).toEqual(['charlie', 'alpha', 'Bravo'])
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'ascending')
    await user.click(heading)
    expect(names()).toEqual(['Bravo', 'alpha', 'charlie'])
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'descending')
    await user.click(heading)
    expect(names()).toEqual(['alpha', 'Bravo', 'charlie'])
  })

  it('sorts stages in their own order and keeps empty values last both ways', async () => {
    const user = userEvent.setup()
    renderTable()
    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(names()).toEqual(['Bravo', 'charlie', 'alpha'])
    await user.click(screen.getByRole('button', { name: 'Close date' }))
    expect(names()).toEqual(['charlie', 'alpha', 'Bravo'])
    await user.click(screen.getByRole('button', { name: 'Close date' }))
    expect(names()).toEqual(['alpha', 'charlie', 'Bravo'])
  })

  it('searches, shows 25 rows a page, and goes back to page 1 on a search', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      name: `Deal ${i + 1}`,
      value: i,
      stage: 'new' as const,
    }))
    renderTable(many)
    expect(names()).toHaveLength(25)
    expect(screen.getByText('1 to 25 of 30 deals')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(names()).toHaveLength(5)
    await user.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'deal 1')
    expect(names()).toEqual([
      'Deal 1',
      'Deal 10',
      'Deal 11',
      'Deal 12',
      'Deal 13',
      'Deal 14',
      'Deal 15',
      'Deal 16',
      'Deal 17',
      'Deal 18',
      'Deal 19',
    ])
  })

  it('opens a row, and labels its Edit and Delete buttons', async () => {
    const user = userEvent.setup()
    const props = renderTable()
    await user.click(screen.getByRole('button', { name: 'Edit Bravo' }))
    expect(props.onEdit).toHaveBeenCalledWith(ROWS[1])
    expect(props.onOpen).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Delete charlie' }))
    expect(props.onDelete).toHaveBeenCalledWith(ROWS[2])
    await user.click(screen.getByText('alpha'))
    expect(props.onOpen).toHaveBeenCalledWith(ROWS[0])
  })

  it('says when there are no records, and offers to add one', async () => {
    const user = userEvent.setup()
    const props = renderTable([])
    expect(screen.getByText('No deals yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    expect(props.onAdd).toHaveBeenCalled()
  })

  it("says No deals match 'acme' for a search with no results", async () => {
    const user = userEvent.setup()
    renderTable([{ id: 1, name: 'Zeta', value: 1, stage: 'new' }])
    await user.type(screen.getByRole('searchbox'), 'acme')
    expect(screen.getByText("No deals match 'acme'")).toBeInTheDocument()
  })

  it('goes back a page with Previous', async () => {
    const user = userEvent.setup()
    renderTable(manyRows(30))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('26 to 30 of 30 deals')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(screen.getByText('1 to 25 of 30 deals')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
  })

  it('goes back to the last page when a delete empties the page shown', async () => {
    const user = userEvent.setup()
    function DeletableTable() {
      const [rows, setRows] = useState(manyRows(26))
      return (
        <DataTable
          rows={rows}
          columns={columns}
          searchText={(r) => r.name}
          rowKey={(r) => r.id}
          rowName={(r) => r.name}
          onOpen={vi.fn()}
          onEdit={vi.fn()}
          onDelete={(gone) => setRows((all) => all.filter((r) => r.id !== gone.id))}
          noun="deal"
          nounPlural="deals"
          onAdd={vi.fn()}
          addLabel="New deal"
        />
      )
    }
    renderWithApp(<DeletableTable />)
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(names()).toEqual(['Deal 26'])
    await user.click(screen.getByRole('button', { name: 'Delete Deal 26' }))
    expect(names()).toHaveLength(25)
    expect(names()[0]).toBe('Deal 1')
  })

  it('shows a plain heading for a column that cannot be sorted', () => {
    renderWithApp(
      <DataTable
        rows={ROWS}
        columns={[{ id: 'name', header: 'Name', cell: (r: Row) => r.name }]}
        searchText={(r) => r.name}
        rowKey={(r) => r.id}
        rowName={(r) => r.name}
        onOpen={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        noun="deal"
        nounPlural="deals"
        onAdd={vi.fn()}
        addLabel="New deal"
      />,
    )
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveAttribute('aria-sort')
    expect(screen.queryByRole('button', { name: 'Name' })).not.toBeInTheDocument()
  })
})

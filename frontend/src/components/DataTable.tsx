import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type RowData,
  type SortDirection,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash } from 'lucide-react'
import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { Tooltip } from './ui/tooltip'
import { Button } from './ui/button'
import { Input } from './ui/input'

const PAGE_SIZE = 25

/** For links and buttons inside a row: they do their own thing, not open the row's page. */
export const stopRowClick = (event: { stopPropagation: () => void }) => event.stopPropagation()

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})

export type Column<T> = {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** What the column sorts by. Undefined means empty, and empty values always go last. */
  sortValue?: (row: T) => string | number | undefined
  /** Right-aligned, in JetBrains Mono. */
  numeric?: boolean
  className?: string
}

/** Ascending order: text ignoring case, numbers as numbers. Table reverses it for descending. */
export function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'en', { sensitivity: 'base', numeric: true })
}

/** Whether a row's search text matches what's typed, ignoring case. */
export function matchesSearch(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.trim().toLowerCase())
}

type Props<T extends RowData> = {
  rows: T[]
  columns: Column<T>[]
  /** Every text shown in the row, linked names and formatted values included. */
  searchText: (row: T) => string
  rowKey: (row: T) => number
  rowName: (row: T) => string
  onOpen: (row: T) => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  /** "deal" and "deals", for the search box and the empty states. */
  noun: string
  nounPlural: string
  onAdd: () => void
  addLabel: string
  /** Above the table, beside the search box, such as the Contacts status tabs. */
  toolbar?: ReactNode
}

export function DataTable<T extends RowData>(props: Props<T>) {
  const {
    rows,
    columns,
    searchText,
    rowKey,
    rowName,
    onOpen,
    onEdit,
    onDelete,
    noun,
    nounPlural,
    onAdd,
    addLabel,
    toolbar,
  } = props
  const [query, setQuery] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE })

  const matchingRows = useMemo(
    () => (query.trim() ? rows.filter((row) => matchesSearch(searchText(row), query)) : rows),
    [rows, query, searchText],
  )
  const definitions = useColumnDefinitions(columns)

  const table = useTable({
    features,
    columns: definitions,
    data: matchingRows,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    sortDescFirst: false,
    autoResetPageIndex: false,
    getRowId: (row: T) => String(rowKey(row)),
  })

  useKeepPageInRange(matchingRows.length, pagination.pageIndex, setPagination)

  const changeQuery = (value: string) => {
    setQuery(value)
    setPagination((p) => ({ ...p, pageIndex: 0 }))
  }

  return (
    <section className="panel p-0">
      <div className="flex items-center gap-4 px-6 pt-5 pb-4">
        <SearchBox query={query} onChange={changeQuery} nounPlural={nounPlural} />
        {toolbar}
      </div>

      {rows.length === 0 ? (
        <NoRecords nounPlural={nounPlural} onAdd={onAdd} addLabel={addLabel} />
      ) : matchingRows.length === 0 ? (
        <p className="px-6 pt-8 pb-12 text-center text-muted">
          No {nounPlural} match '{query.trim()}'
        </p>
      ) : (
        <table className="w-full border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-t border-line">
                {group.headers.map((header, index) => (
                  <HeaderCell
                    key={header.id}
                    column={columns[index]}
                    sorted={header.column.getIsSorted()}
                    canSort={header.column.getCanSort()}
                    onToggleSort={header.column.getToggleSortingHandler()}
                  />
                ))}
                <th scope="col" className="w-24 pr-6">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <BodyRow
                key={row.id}
                item={row.original}
                name={rowName(row.original)}
                columns={columns}
                onOpen={onOpen}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        </table>
      )}

      {matchingRows.length > PAGE_SIZE && (
        <Pager
          pageIndex={pagination.pageIndex}
          total={matchingRows.length}
          nounPlural={nounPlural}
          hasPrevious={table.getCanPreviousPage()}
          hasNext={table.getCanNextPage()}
          onPrevious={() => table.previousPage()}
          onNext={() => table.nextPage()}
        />
      )}
      {matchingRows.length > 0 && matchingRows.length <= PAGE_SIZE && <div className="h-2" aria-hidden />}
      <span className="sr-only" aria-live="polite">
        {query.trim() ? `${matchingRows.length} ${matchingRows.length === 1 ? noun : nounPlural} found` : ''}
      </span>
    </section>
  )
}

/** Our column specs as TanStack's definitions, so the table can sort by each one's sortValue. */
function useColumnDefinitions<T extends RowData>(columns: Column<T>[]) {
  return useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => column.sortValue?.(row),
        enableSorting: Boolean(column.sortValue),
        sortUndefined: 'last' as const,
        sortFn: (a, b, id) => compareValues(a.getValue(id), b.getValue(id)),
      })),
    [columns],
  )
}

/** A page that no longer exists after a delete or a search goes back to the last one. */
function useKeepPageInRange(
  rowCount: number,
  pageIndex: number,
  setPagination: Dispatch<SetStateAction<PaginationState>>,
) {
  const pageCount = Math.max(1, Math.ceil(rowCount / PAGE_SIZE))
  useEffect(() => {
    if (pageIndex >= pageCount) setPagination((p) => ({ ...p, pageIndex: pageCount - 1 }))
  }, [pageCount, pageIndex, setPagination])
}

function SearchBox({
  query,
  onChange,
  nounPlural,
}: {
  query: string
  onChange: (value: string) => void
  nounPlural: string
}) {
  return (
    <div className="relative w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <Input
        type="search"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`Search ${nounPlural}`}
        aria-label={`Search ${nounPlural}`}
        className="pl-9"
      />
    </div>
  )
}

function NoRecords({ nounPlural, onAdd, addLabel }: { nounPlural: string; onAdd: () => void; addLabel: string }) {
  return (
    <div className="px-6 pt-10 pb-14 text-center">
      <p className="text-[16px] font-semibold">No {nounPlural} yet</p>
      <Button className="mt-4" onClick={onAdd}>
        <Plus className="size-4" aria-hidden />
        {addLabel}
      </Button>
    </div>
  )
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function HeaderCell<T>({
  column,
  sorted,
  canSort,
  onToggleSort,
}: {
  column: Column<T>
  sorted: false | SortDirection
  canSort: boolean
  onToggleSort: ((event: unknown) => void) | undefined
}) {
  return (
    <th
      scope="col"
      aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
      className={cn(
        'px-4 py-2.5 text-[12.5px] font-medium whitespace-nowrap text-muted first:pl-6',
        column.numeric && 'text-right',
      )}
    >
      {canSort ? (
        <button
          type="button"
          onClick={onToggleSort}
          className={cn(
            'inline-flex items-center gap-1 hover:text-ink',
            sorted && 'text-ink',
            column.numeric && 'flex-row-reverse',
          )}
        >
          {column.header}
          {sorted === 'asc' && <ArrowUp className="size-3.5" aria-hidden />}
          {sorted === 'desc' && <ArrowDown className="size-3.5" aria-hidden />}
        </button>
      ) : (
        column.header
      )}
    </th>
  )
}

function BodyRow<T>({
  item,
  name,
  columns,
  onOpen,
  onEdit,
  onDelete,
}: {
  item: T
  name: string
  columns: Column<T>[]
  onOpen: (row: T) => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
}) {
  return (
    <tr onClick={() => onOpen(item)} className="cursor-pointer border-t border-line hover:bg-hover">
      {columns.map((column) => (
        <td
          key={column.id}
          className={cn('px-4 py-3 align-middle first:pl-6', column.numeric && 'num text-right', column.className)}
        >
          {column.cell(item)}
        </td>
      ))}
      {/* Clicking Edit or Delete shouldn't also open the row. */}
      <td className="pr-6 text-right whitespace-nowrap" onClick={stopRowClick}>
        <Tooltip label="Edit">
          <Button variant="quiet" size="icon" aria-label={`Edit ${name}`} onClick={() => onEdit(item)}>
            <Pencil className="size-4" aria-hidden />
          </Button>
        </Tooltip>
        <Tooltip label="Delete">
          <Button
            variant="quiet"
            size="icon"
            aria-label={`Delete ${name}`}
            onClick={() => onDelete(item)}
            className="hover:text-raspberry-text"
          >
            <Trash className="size-4" aria-hidden />
          </Button>
        </Tooltip>
      </td>
    </tr>
  )
}

/** "1 to 25 of 30 deals", with the previous and next page buttons. */
function Pager({
  pageIndex,
  total,
  nounPlural,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
}: {
  pageIndex: number
  total: number
  nounPlural: string
  hasPrevious: boolean
  hasNext: boolean
  onPrevious: () => void
  onNext: () => void
}) {
  const firstShown = pageIndex * PAGE_SIZE + 1
  const lastShown = Math.min(firstShown + PAGE_SIZE - 1, total)
  return (
    <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-3 text-[13px] text-muted">
      <span>
        {firstShown} to {lastShown} of {total} {nounPlural}
      </span>
      <Button variant="quiet" size="icon" aria-label="Previous page" disabled={!hasPrevious} onClick={onPrevious}>
        <ChevronLeft className="size-4" aria-hidden />
      </Button>
      <Button variant="quiet" size="icon" aria-label="Next page" disabled={!hasNext} onClick={onNext}>
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </div>
  )
}

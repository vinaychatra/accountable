import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { type Column, DataTable } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { PageHeader } from '@/components/PageHeader'
import { LateTag, StagePill } from '@/components/Pills'
import { TableSkeleton } from '@/components/Skeletons'
import { date, money, percent, plural } from '@/lib/format'
import { STAGE_ORDER, STAGES } from '@/lib/stages'
import { cn } from '@/lib/utils'
import { type Deal, useDeals, useDeleteDeal } from './api'
import { DealForm } from './DealForm'

const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()

/** The close date, in Raspberry with a Late tag when an open deal is past it. */
export function CloseDate({ deal }: { deal: Deal }) {
  if (!deal.close_date) return null
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn('num', deal.is_late && 'font-semibold text-raspberry-text')}>{date(deal.close_date)}</span>
      {deal.is_late && <LateTag />}
    </span>
  )
}

const columns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (d) => (
      <Link to={`/deals/${d.id}`} onClick={stop} className="font-semibold text-ink">
        {d.name}
      </Link>
    ),
    sortValue: (d) => d.name,
  },
  {
    id: 'organization',
    header: 'Organization',
    cell: (d) =>
      d.organization && (
        <Link to={`/organizations/${d.organization.id}`} onClick={stop}>
          {d.organization.name}
        </Link>
      ),
    sortValue: (d) => d.organization?.name,
  },
  {
    id: 'contact',
    header: 'Main contact',
    cell: (d) =>
      d.contact && (
        <Link to={`/contacts/${d.contact.id}`} onClick={stop}>
          {d.contact.name}
        </Link>
      ),
    sortValue: (d) => d.contact?.name,
  },
  { id: 'stage', header: 'Stage', cell: (d) => <StagePill stage={d.stage} />, sortValue: (d) => STAGE_ORDER.indexOf(d.stage) },
  { id: 'value', header: 'Value', numeric: true, cell: (d) => money(d.value), sortValue: (d) => d.value },
  { id: 'probability', header: 'Probability', numeric: true, cell: (d) => percent(d.probability), sortValue: (d) => d.probability },
  { id: 'expected', header: 'Expected revenue', numeric: true, cell: (d) => money(d.expected), sortValue: (d) => d.expected },
  { id: 'close', header: 'Close date', cell: (d) => <CloseDate deal={d} />, sortValue: (d) => d.close_date ?? undefined },
]

const searchText = (d: Deal) =>
  [
    d.name,
    d.organization?.name,
    d.contact?.name,
    STAGES[d.stage].label,
    money(d.value),
    percent(d.probability),
    money(d.expected),
    d.close_date && date(d.close_date),
    d.is_late && 'Late',
  ].join(' ')

export function DealsPage() {
  const navigate = useNavigate()
  const { data } = useDeals()
  const remove = useDeleteDeal()
  const [form, setForm] = useState<{ open: boolean; deal?: Deal }>({ open: false })
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const open = data?.filter((d) => d.stage !== 'won' && d.stage !== 'lost').length ?? 0

  return (
    <>
      <PageHeader title="Deals" subtitle={data && `${plural(data.length, 'deal')}, ${open} open`} />
      {data ? (
        <DataTable
          rows={data}
          columns={columns}
          searchText={searchText}
          rowKey={(d) => d.id}
          rowName={(d) => d.name}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={(deal) => setForm({ open: true, deal })}
          onDelete={(d) => setDeleting({ kind: 'deal', id: d.id, name: d.name })}
          noun="deal"
          nounPlural="deals"
          onAdd={() => setForm({ open: true })}
          addLabel="New deal"
        />
      ) : (
        <TableSkeleton />
      )}
      <DealForm open={form.open} deal={form.deal} onOpenChange={(isOpen) => setForm((f) => ({ ...f, open: isOpen }))} />
      <DeleteDialog
        target={deleting}
        onOpenChange={(isOpen) => !isOpen && setDeleting(null)}
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id)
          toast.success('Deal deleted')
        }}
      />
    </>
  )
}

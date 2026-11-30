import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Timeline } from '@/activities/Timeline'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { NotFound } from '@/components/NotFound'
import { StagePill } from '@/components/Pills'
import { Detail, RecordHeader } from '@/components/RecordHeader'
import { PanelSkeleton } from '@/components/Skeletons'
import { ApiError } from '@/lib/api'
import { money, percent } from '@/lib/format'
import { useDeal, useDeleteDeal } from './api'
import { DealForm } from './DealForm'
import { CloseDate } from './DealsPage'

export function DealPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [gone, setGone] = useState(false)
  const { data: deal, error } = useDeal(id, Number.isInteger(id) && !gone)
  const remove = useDeleteDeal()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (!Number.isInteger(id) || (error instanceof ApiError && error.status === 404)) {
    return <NotFound message="This deal doesn't exist. It may have been deleted." to="/deals" linkLabel="Go to deals" />
  }
  if (!deal) return <PanelSkeleton height="h-32" />
  const closed = deal.stage === 'won' || deal.stage === 'lost'

  return (
    <div className="space-y-5">
      <RecordHeader
        title={deal.name}
        kind="Deal"
        badges={<StagePill stage={deal.stage} />}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting({ kind: 'deal', id, name: deal.name })}
      >
        <Detail label="Value">
          <span className="num text-[16px] font-semibold">{money(deal.value)}</span>
        </Detail>
        <Detail label="Probability of close">
          <span className="num">{percent(deal.probability)}</span>
        </Detail>
        <Detail label="Expected revenue">
          <span className="num">{money(deal.expected)}</span>
        </Detail>
        <Detail label={closed ? 'Closed' : 'Expected close'}>{deal.close_date && <CloseDate deal={deal} />}</Detail>
        <Detail label="Organization">
          {deal.organization && <Link to={`/organizations/${deal.organization.id}`}>{deal.organization.name}</Link>}
        </Detail>
        <Detail label="Main contact">{deal.contact && <Link to={`/contacts/${deal.contact.id}`}>{deal.contact.name}</Link>}</Detail>
      </RecordHeader>
      <div className="max-w-[860px]">
        <Timeline entries={deal.timeline} on={{ deal_id: id }} />
      </div>

      <DealForm open={editing} deal={deal} onOpenChange={setEditing} />
      <DeleteDialog
        target={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={async () => {
          setGone(true)
          try {
            await remove.mutateAsync(id)
          } catch (failure) {
            setGone(false)
            throw failure
          }
          toast.success('Deal deleted')
          navigate('/deals')
        }}
      />
    </div>
  )
}

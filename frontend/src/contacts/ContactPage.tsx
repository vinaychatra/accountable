import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Timeline } from '@/activities/Timeline'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { NotFound } from '@/components/NotFound'
import { StagePill, StatusPill } from '@/components/Pills'
import { Detail, RecordHeader } from '@/components/RecordHeader'
import { PanelSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { DealForm } from '@/deals/DealForm'
import { CloseDate } from '@/deals/DealsPage'
import { ApiError } from '@/lib/api'
import { money } from '@/lib/format'
import { useContact, useDeleteContact } from './api'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [gone, setGone] = useState(false)
  const { data: contact, error } = useContact(id, Number.isInteger(id) && !gone)
  const remove = useDeleteContact()
  const [editing, setEditing] = useState(false)
  const [addingDeal, setAddingDeal] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (!Number.isInteger(id) || (error instanceof ApiError && error.status === 404)) {
    return <NotFound message="This contact doesn't exist. It may have been deleted." to="/contacts" linkLabel="Go to contacts" />
  }
  if (!contact) return <PanelSkeleton height="h-32" />

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-5">
      <div className="space-y-5">
        <RecordHeader
          title={contact.name}
          kind="Contact"
          badges={<StatusPill status={contact.status} />}
          onEdit={() => setEditing(true)}
          onDelete={() => setDeleting({ kind: 'contact', id, name: contact.name })}
        >
          <Detail label="Job title">{contact.job_title}</Detail>
          <Detail label="Organization">
            {contact.organization && <Link to={`/organizations/${contact.organization.id}`}>{contact.organization.name}</Link>}
          </Detail>
          <Detail label="Email">{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}</Detail>
          <Detail label="Phone">{contact.phone}</Detail>
        </RecordHeader>
        <Timeline entries={contact.timeline} on={{ contact_id: id }} />
      </div>

      <section className="panel" aria-labelledby="contact-deals">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="contact-deals" className="text-[16px] font-semibold">
            Deals as main contact
          </h2>
          <Button variant="secondary" size="sm" onClick={() => setAddingDeal(true)}>
            <Plus className="size-4" aria-hidden />
            Add deal
          </Button>
        </div>
        {contact.deals.length === 0 ? (
          <p className="py-4 text-muted">No deals yet.</p>
        ) : (
          <ul>
            {contact.deals.map((deal) => (
              <li key={deal.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-t border-line py-2.5 first:border-t-0">
                <Link to={`/deals/${deal.id}`} className="font-semibold text-ink">
                  {deal.name}
                </Link>
                <span className="num text-right font-semibold">{money(deal.value)}</span>
                <span className="flex items-center gap-3">
                  <StagePill stage={deal.stage} />
                  <span className="text-[12.5px]">
                    <CloseDate deal={deal} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ContactForm open={editing} contact={contact} onOpenChange={setEditing} />
      <DealForm
        open={addingDeal}
        initial={{ contactId: id, organizationId: contact.organization?.id }}
        onOpenChange={setAddingDeal}
      />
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
          toast.success('Contact deleted')
          navigate('/contacts')
        }}
      />
    </div>
  )
}

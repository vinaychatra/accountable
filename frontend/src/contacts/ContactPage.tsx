import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Timeline } from '@/activities/Timeline'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { NotFound } from '@/components/NotFound'
import { StatusPill } from '@/components/Pills'
import { Detail, RecordHeader } from '@/components/RecordHeader'
import { PanelSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { DealForm } from '@/deals/DealForm'
import type { Deal } from '@/deals/api'
import { DealList } from '@/deals/DealList'
import { ApiError } from '@/lib/api'
import { useDeleteAndLeave } from '@/lib/useDeleteAndLeave'
import { useContact, useDeleteContact } from './api'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = Number(useParams().id)
  const remove = useDeleteContact()
  const { gone, deleteAndLeave } = useDeleteAndLeave(() => remove.mutateAsync(id), 'Contact deleted', '/contacts')
  const { data: contact, error } = useContact(id, Number.isInteger(id) && !gone)
  const [editing, setEditing] = useState(false)
  const [addingDeal, setAddingDeal] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (!Number.isInteger(id) || (error instanceof ApiError && error.status === 404)) {
    return (
      <NotFound
        message="This contact doesn't exist. It may have been deleted."
        to="/contacts"
        linkLabel="Go to contacts"
      />
    )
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
            {contact.organization && (
              <Link to={`/organizations/${contact.organization.id}`}>{contact.organization.name}</Link>
            )}
          </Detail>
          <Detail label="Email">{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}</Detail>
          <Detail label="Phone">{contact.phone}</Detail>
        </RecordHeader>
        <Timeline entries={contact.timeline} on={{ contact_id: id }} />
      </div>

      <DealsPanel deals={contact.deals} onAdd={() => setAddingDeal(true)} />

      <ContactForm open={editing} contact={contact} onOpenChange={setEditing} />
      <DealForm
        open={addingDeal}
        initial={{ contactId: id, organizationId: contact.organization?.id }}
        onOpenChange={setAddingDeal}
      />
      <DeleteDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onConfirm={deleteAndLeave} />
    </div>
  )
}

function DealsPanel({ deals, onAdd }: { deals: Deal[]; onAdd: () => void }) {
  return (
    <section className="panel" aria-labelledby="contact-deals">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="contact-deals" className="text-[16px] font-semibold">
          Deals as main contact
        </h2>
        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          Add deal
        </Button>
      </div>
      <DealList deals={deals} />
    </section>
  )
}

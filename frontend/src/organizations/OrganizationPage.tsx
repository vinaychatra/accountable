import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Contact } from '@/contacts/api'
import { ContactForm } from '@/contacts/ContactForm'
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
import { useDeleteOrganization, useOrganization } from './api'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './WebsiteLink'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const remove = useDeleteOrganization()
  const { gone, deleteAndLeave } = useDeleteAndLeave(
    () => remove.mutateAsync(id),
    'Organization deleted',
    '/organizations',
  )
  const { data: organization, error } = useOrganization(id, Number.isInteger(id) && !gone)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (!Number.isInteger(id) || (error instanceof ApiError && error.status === 404)) {
    return (
      <NotFound
        message="This organization doesn't exist. It may have been deleted."
        to="/organizations"
        linkLabel="Go to organizations"
      />
    )
  }
  if (!organization) return <PanelSkeleton height="h-32" />

  return (
    <div className="space-y-5">
      <RecordHeader
        title={organization.name}
        kind="Organization"
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting({ kind: 'organization', id, name: organization.name })}
      >
        <Detail label="Industry">{organization.industry}</Detail>
        <Detail label="Website">{organization.website && <WebsiteLink website={organization.website} />}</Detail>
        <Detail label="Notes" wide>
          {organization.notes}
        </Detail>
      </RecordHeader>

      <div className="grid grid-cols-2 gap-5">
        <ContactsPanel contacts={organization.contacts} onAdd={() => setAdding('contact')} />
        <DealsPanel deals={organization.deals} onAdd={() => setAdding('deal')} />
      </div>

      <OrganizationForm open={editing} organization={organization} onOpenChange={setEditing} />
      <ContactForm
        open={adding === 'contact'}
        initial={{ organizationId: id }}
        onOpenChange={(open) => !open && setAdding(null)}
      />
      <DealForm
        open={adding === 'deal'}
        initial={{ organizationId: id }}
        onOpenChange={(open) => !open && setAdding(null)}
      />
      <DeleteDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onConfirm={deleteAndLeave} />
    </div>
  )
}

function ContactsPanel({ contacts, onAdd }: { contacts: Contact[]; onAdd: () => void }) {
  return (
    <section className="panel" aria-labelledby="org-contacts">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="org-contacts" className="text-[16px] font-semibold">
          Contacts
        </h2>
        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          Add contact
        </Button>
      </div>
      {contacts.length === 0 ? (
        <p className="py-4 text-muted">No contacts yet.</p>
      ) : (
        <ul>
          {contacts.map((contact) => (
            <li key={contact.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
              <div className="min-w-0">
                <Link to={`/contacts/${contact.id}`} className="font-semibold text-ink">
                  {contact.name}
                </Link>
                {contact.job_title && <p className="text-[12.5px] text-muted">{contact.job_title}</p>}
              </div>
              <span className="ml-auto">
                <StatusPill status={contact.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DealsPanel({ deals, onAdd }: { deals: Deal[]; onAdd: () => void }) {
  return (
    <section className="panel" aria-labelledby="org-deals">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="org-deals" className="text-[16px] font-semibold">
          Deals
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

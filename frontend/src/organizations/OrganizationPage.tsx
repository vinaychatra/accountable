import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ContactForm } from '@/contacts/ContactForm'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { NotFound } from '@/components/NotFound'
import { StagePill, StatusPill } from '@/components/Pills'
import { Detail, RecordHeader } from '@/components/RecordHeader'
import { PanelSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { DealForm } from '@/deals/DealForm'
import { CloseDate } from '@/deals/DealsPage'
import { ApiError } from '@/lib/api'
import { money, websiteHref } from '@/lib/format'
import { useDeleteOrganization, useOrganization } from './api'
import { OrganizationForm } from './OrganizationForm'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  // Once deleted, the page stops asking for the record, so nothing asks for what's gone.
  const [gone, setGone] = useState(false)
  const { data: organization, error } = useOrganization(id, Number.isInteger(id) && !gone)
  const remove = useDeleteOrganization()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (!Number.isInteger(id) || (error instanceof ApiError && error.status === 404)) {
    return <NotFound message="This organization doesn't exist. It may have been deleted." to="/organizations" linkLabel="Go to organizations" />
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
        <Detail label="Website">
          {organization.website && (
            <a href={websiteHref(organization.website)} target="_blank" rel="noreferrer">
              {organization.website}
            </a>
          )}
        </Detail>
        <Detail label="Notes" wide>
          {organization.notes}
        </Detail>
      </RecordHeader>

      <div className="grid grid-cols-2 gap-5">
        <section className="panel" aria-labelledby="org-contacts">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="org-contacts" className="text-[16px] font-semibold">
              Contacts
            </h2>
            <Button variant="secondary" size="sm" onClick={() => setAdding('contact')}>
              <Plus className="size-4" aria-hidden />
              Add contact
            </Button>
          </div>
          {organization.contacts.length === 0 ? (
            <p className="py-4 text-muted">No contacts yet.</p>
          ) : (
            <ul>
              {organization.contacts.map((contact) => (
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

        <section className="panel" aria-labelledby="org-deals">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="org-deals" className="text-[16px] font-semibold">
              Deals
            </h2>
            <Button variant="secondary" size="sm" onClick={() => setAdding('deal')}>
              <Plus className="size-4" aria-hidden />
              Add deal
            </Button>
          </div>
          {organization.deals.length === 0 ? (
            <p className="py-4 text-muted">No deals yet.</p>
          ) : (
            <ul>
              {organization.deals.map((deal) => (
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
      </div>

      <OrganizationForm open={editing} organization={organization} onOpenChange={setEditing} />
      <ContactForm open={adding === 'contact'} initial={{ organizationId: id }} onOpenChange={(open) => !open && setAdding(null)} />
      <DealForm open={adding === 'deal'} initial={{ organizationId: id }} onOpenChange={(open) => !open && setAdding(null)} />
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
          toast.success('Organization deleted')
          navigate('/organizations')
        }}
      />
    </div>
  )
}

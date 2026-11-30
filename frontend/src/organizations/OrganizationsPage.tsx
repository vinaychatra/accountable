import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { type Column, DataTable } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { PageHeader } from '@/components/PageHeader'
import { TableSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { money, plural, websiteHref } from '@/lib/format'
import { type Organization, type OrganizationRow, useDeleteOrganization, useOrganizations } from './api'
import { OrganizationForm } from './OrganizationForm'

const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()

const columns: Column<OrganizationRow>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (o) => (
      <Link to={`/organizations/${o.id}`} onClick={stop} className="font-semibold text-ink">
        {o.name}
      </Link>
    ),
    sortValue: (o) => o.name,
  },
  { id: 'industry', header: 'Industry', cell: (o) => o.industry, sortValue: (o) => o.industry ?? undefined },
  {
    id: 'website',
    header: 'Website',
    cell: (o) =>
      o.website && (
        <a href={websiteHref(o.website)} target="_blank" rel="noreferrer" onClick={stop}>
          {o.website}
        </a>
      ),
    sortValue: (o) => o.website ?? undefined,
  },
  { id: 'contacts', header: 'Contacts', numeric: true, cell: (o) => o.contact_count, sortValue: (o) => o.contact_count },
  { id: 'open-deals', header: 'Open deals', numeric: true, cell: (o) => o.open_deal_count, sortValue: (o) => o.open_deal_count },
  { id: 'open-value', header: 'Open pipeline', numeric: true, cell: (o) => money(o.open_value), sortValue: (o) => o.open_value },
]

const searchText = (o: OrganizationRow) =>
  [o.name, o.industry, o.website, o.contact_count, o.open_deal_count, money(o.open_value)].join(' ')

export function OrganizationsPage() {
  const navigate = useNavigate()
  const { data } = useOrganizations()
  const remove = useDeleteOrganization()
  const [form, setForm] = useState<{ open: boolean; organization?: Organization }>({ open: false })
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  return (
    <>
      <PageHeader title="Organizations" subtitle={data && plural(data.length, 'organization')}>
        <Button onClick={() => setForm({ open: true })}>
          <Plus className="size-4" aria-hidden />
          New organization
        </Button>
      </PageHeader>
      {data ? (
        <DataTable
          rows={data}
          columns={columns}
          searchText={searchText}
          rowKey={(o) => o.id}
          rowName={(o) => o.name}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={(organization) => setForm({ open: true, organization })}
          onDelete={(o) => setDeleting({ kind: 'organization', id: o.id, name: o.name })}
          noun="organization"
          nounPlural="organizations"
          onAdd={() => setForm({ open: true })}
          addLabel="New organization"
        />
      ) : (
        <TableSkeleton />
      )}
      <OrganizationForm open={form.open} organization={form.organization} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} />
      <DeleteDialog
        target={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id)
          toast.success('Organization deleted')
        }}
      />
    </>
  )
}

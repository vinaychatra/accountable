import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { type Column, DataTable, stopRowClick } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { PageHeader } from '@/components/PageHeader'
import { StatusPill } from '@/components/Pills'
import { TableSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { date, plural } from '@/lib/format'
import { STATUS_ORDER, STATUSES, type Status } from '@/lib/stages'
import { cn } from '@/lib/utils'
import { type Contact, type ContactRow, useContacts, useDeleteContact } from './api'
import { ContactForm } from './ContactForm'

const columns: Column<ContactRow>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (c) => (
      <Link to={`/contacts/${c.id}`} onClick={stopRowClick} className="font-semibold text-ink">
        {c.name}
      </Link>
    ),
    sortValue: (c) => c.name,
  },
  {
    id: 'organization',
    header: 'Organization',
    cell: (c) =>
      c.organization && (
        <Link to={`/organizations/${c.organization.id}`} onClick={stopRowClick}>
          {c.organization.name}
        </Link>
      ),
    sortValue: (c) => c.organization?.name,
  },
  { id: 'job', header: 'Job title', cell: (c) => c.job_title, sortValue: (c) => c.job_title ?? undefined },
  {
    id: 'email',
    header: 'Email',
    cell: (c) =>
      c.email && (
        <a href={`mailto:${c.email}`} onClick={stopRowClick}>
          {c.email}
        </a>
      ),
    sortValue: (c) => c.email ?? undefined,
  },
  {
    id: 'phone',
    header: 'Phone',
    cell: (c) => c.phone,
    sortValue: (c) => c.phone ?? undefined,
    className: 'whitespace-nowrap',
  },
  {
    id: 'status',
    header: 'Status',
    cell: (c) => <StatusPill status={c.status} />,
    sortValue: (c) => STATUS_ORDER.indexOf(c.status),
  },
  {
    id: 'last-activity',
    header: 'Last activity',
    cell: (c) => c.last_activity && <span className="num whitespace-nowrap">{date(c.last_activity)}</span>,
    sortValue: (c) => c.last_activity ?? undefined,
  },
]

const searchText = (c: ContactRow) =>
  [
    c.name,
    c.organization?.name,
    c.job_title,
    c.email,
    c.phone,
    STATUSES[c.status].label,
    c.last_activity && date(c.last_activity),
  ].join(' ')

const STATUS_TABS: { status: Status | null; label: string }[] = [
  { status: null, label: 'All' },
  { status: 'lead', label: 'Leads' },
  { status: 'qualified', label: 'Qualified' },
  { status: 'customer', label: 'Customers' },
]

function StatusTabs({
  contacts,
  active,
  onChange,
}: {
  contacts: ContactRow[] | undefined
  active: Status | null
  onChange: (status: Status | null) => void
}) {
  const countFor = (status: Status | null) => {
    if (!contacts) return 0
    return status ? contacts.filter((c) => c.status === status).length : contacts.length
  }

  return (
    <div role="group" aria-label="Filter by status" className="flex gap-1 rounded-control bg-page p-1">
      {STATUS_TABS.map((tab) => {
        const isActive = tab.status === active
        return (
          <button
            key={tab.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(tab.status)}
            className={cn(
              'inline-flex h-7 items-center gap-2 rounded-[6px] px-3 text-[13px] font-medium text-muted hover:text-ink',
              isActive && 'bg-white font-semibold text-ink shadow-card',
            )}
          >
            {tab.label}
            <span className="num text-[12px] text-muted">{countFor(tab.status)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ContactsPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = STATUS_ORDER.find((s) => s === params.get('status')) ?? null
  const { data } = useContacts()
  const remove = useDeleteContact()
  const [form, setForm] = useState<{ open: boolean; contact?: Contact }>({ open: false })
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const rows = data && status ? data.filter((c) => c.status === status) : data

  const tabs = (
    <StatusTabs contacts={data} active={status} onChange={(next) => setParams(next ? { status: next } : {})} />
  )

  return (
    <>
      <PageHeader title="Contacts" subtitle={data && plural(data.length, 'contact')}>
        <Button onClick={() => setForm({ open: true })}>
          <Plus className="size-4" aria-hidden />
          New contact
        </Button>
      </PageHeader>
      {rows ? (
        <DataTable
          key={status ?? 'all'}
          rows={rows}
          columns={columns}
          searchText={searchText}
          rowKey={(c) => c.id}
          rowName={(c) => c.name}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={(contact) => setForm({ open: true, contact })}
          onDelete={(c) => setDeleting({ kind: 'contact', id: c.id, name: c.name })}
          noun="contact"
          nounPlural="contacts"
          onAdd={() => setForm({ open: true })}
          addLabel="New contact"
          toolbar={tabs}
        />
      ) : (
        <TableSkeleton />
      )}
      <ContactForm
        open={form.open}
        contact={form.contact}
        initial={{ status: status ?? 'lead' }}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
      />
      <DeleteDialog
        target={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id)
          toast.success('Contact deleted')
        }}
      />
    </>
  )
}

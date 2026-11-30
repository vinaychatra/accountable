import { Pencil, Trash } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTitle } from '@/lib/utils'
import { Button } from './ui/button'

/** The panel at the top of a record's page: its name, details, and Edit and Delete. */
export function RecordHeader({
  title,
  kind,
  badges,
  onEdit,
  onDelete,
  children,
}: {
  title: string
  kind: string
  badges?: ReactNode
  onEdit: () => void
  onDelete: () => void
  children: ReactNode
}) {
  useTitle(title)
  return (
    <section className="panel px-7 py-6">
      <div className="flex items-start gap-4">
        <div className="min-w-0">
          <p className="text-[12.5px] text-muted">{kind}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em]">{title}</h1>
            {badges}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button variant="secondary" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </Button>
          <Button
            variant="secondary"
            onClick={onDelete}
            className="text-raspberry-text shadow-[inset_0_0_0_1px_var(--color-raspberry-text)]"
          >
            <Trash className="size-4" aria-hidden />
            Delete
          </Button>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-8 gap-y-4">{children}</dl>
    </section>
  )
}

/** One detail in a record's header. An empty one shows "None" in muted text. */
export function Detail({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  const empty = children === null || children === undefined || children === '' || children === false
  return (
    <div className={wide ? 'col-span-full' : undefined}>
      <dt className="text-[12.5px] text-muted">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line">{empty ? <span className="text-muted">None</span> : children}</dd>
    </div>
  )
}

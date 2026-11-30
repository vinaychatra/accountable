import { Pencil, Trash } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { StagePill } from '@/components/Pills'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip } from '@/components/ui/tooltip'
import { dateShort, dateTime, daysAway } from '@/lib/format'
import { ACTIVITY_TYPES } from '@/lib/stages'
import { cn } from '@/lib/utils'
import { ActivityForm } from './ActivityForm'
import { type TimelineEntry, useDeleteActivity, useMarkDone } from './api'
import { LogActivity } from './LogActivity'

type Props = {
  entries: TimelineEntry[]
  /** The contact or deal this timeline belongs to, where new activities are logged. */
  on: { contact_id: number } | { deal_id: number }
}

/** Everything that happened with a contact or deal, newest first, with the "Log activity" box on top. */
export function Timeline({ entries, on }: Props) {
  const [editing, setEditing] = useState<TimelineEntry | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const remove = useDeleteActivity()
  const showDeal = 'contact_id' in on

  return (
    <section className="panel" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="mb-4 text-[16px] font-semibold">
        Timeline
      </h2>
      <LogActivity on={on} />
      {entries.length === 0 ? (
        <p className="py-8 text-center text-muted">Nothing logged yet.</p>
      ) : (
        <ol className="relative mt-5 before:absolute before:top-4 before:bottom-4 before:left-[15px] before:w-0.5 before:rounded before:bg-line">
          {entries.map((entry) => (
            <Entry
              key={entry.id}
              entry={entry}
              showDeal={showDeal}
              onEdit={() => setEditing(entry)}
              onDelete={() =>
                setDeleting({ kind: 'activity', id: entry.id, name: entry.description, activityType: ACTIVITY_TYPES[entry.type].label.toLowerCase() })
              }
            />
          ))}
        </ol>
      )}
      <ActivityForm entry={editing} onOpenChange={(open) => !open && setEditing(null)} />
      <DeleteDialog
        target={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id)
          toast.success('Activity deleted')
        }}
      />
    </section>
  )
}

function Entry({ entry, showDeal, onEdit, onDelete }: { entry: TimelineEntry; showDeal: boolean; onEdit: () => void; onDelete: () => void }) {
  const look = ACTIVITY_TYPES[entry.type]
  const Icon = look.icon
  const markDone = useMarkDone()
  const isStageChange = entry.type === 'stage_change'

  return (
    <li className="group relative grid grid-cols-[32px_1fr_auto] gap-3 py-3" aria-label={isStageChange ? entry.description : `${look.label}: ${entry.description}`}>
      <span className="relative grid size-8 place-items-center rounded-full shadow-[0_0_0_3px_#fff]" style={{ background: look.tint, color: look.text }}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 pt-1">
        {isStageChange && entry.from_stage && entry.to_stage ? (
          <p className="flex flex-wrap items-center gap-1.5">
            Moved from <StagePill stage={entry.from_stage} /> to <StagePill stage={entry.to_stage} />
          </p>
        ) : (
          <p className="whitespace-pre-line">{entry.description}</p>
        )}
        <p className="mt-0.5 text-[12.5px] text-muted">
          {look.label}, {dateTime(entry.occurred_at)}
          {showDeal && entry.on.kind === 'deal' && (
            <>
              <span className="ml-3">
                On deal: <Link to={`/deals/${entry.on.id}`}>{entry.on.name}</Link>
              </span>
            </>
          )}
        </p>
        {entry.follow_up_date && (
          <div className="mt-2 flex items-center gap-2.5 text-[13px]">
            <Checkbox
              checked={entry.follow_up_done}
              disabled={markDone.isPending}
              aria-label={entry.follow_up_done ? `Mark not done: ${entry.description}` : `Mark done: ${entry.description}`}
              onCheckedChange={(checked) =>
                markDone.mutate(
                  { id: entry.id, done: checked === true },
                  { onError: () => toast.error("Couldn't change the follow-up. Try again.") },
                )
              }
            />
            <span>Follow-up {dateShort(entry.follow_up_date)}</span>
            <FollowUpState entry={entry} />
          </div>
        )}
      </div>
      {!isStageChange && (
        <div className="flex items-start gap-0.5 pt-0.5">
          <Tooltip label="Edit">
            <Button variant="quiet" size="icon" aria-label={`Edit ${look.label.toLowerCase()}: ${entry.description}`} onClick={onEdit}>
              <Pencil className="size-4" aria-hidden />
            </Button>
          </Tooltip>
          <Tooltip label="Delete">
            <Button
              variant="quiet"
              size="icon"
              aria-label={`Delete ${look.label.toLowerCase()}: ${entry.description}`}
              onClick={onDelete}
              className="hover:text-raspberry-text"
            >
              <Trash className="size-4" aria-hidden />
            </Button>
          </Tooltip>
        </div>
      )}
    </li>
  )
}

function FollowUpState({ entry }: { entry: TimelineEntry }) {
  const state = entry.follow_up_state
  const styles = {
    overdue: 'bg-raspberry-tint text-raspberry-text',
    upcoming: 'bg-sea-tint text-sea-text',
    later: 'bg-page text-muted',
    done: 'bg-page text-muted',
  } as const
  if (!state || !entry.follow_up_date) return null
  const near = daysAway(entry.follow_up_date)
  const words = state === 'done' ? 'Done' : state === 'overdue' ? near : state === 'later' ? 'Upcoming' : `Upcoming, ${near.toLowerCase()}`
  return <span className={cn('rounded-full px-2 text-[12px] leading-[20px] font-semibold', styles[state])}>{words}</span>
}

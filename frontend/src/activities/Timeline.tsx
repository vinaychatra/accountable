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
                setDeleting({
                  kind: 'activity',
                  id: entry.id,
                  name: entry.description,
                  activityType: ACTIVITY_TYPES[entry.type].label.toLowerCase(),
                })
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

function Entry({
  entry,
  showDeal,
  onEdit,
  onDelete,
}: {
  entry: TimelineEntry
  showDeal: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const activityType = ACTIVITY_TYPES[entry.type]
  const Icon = activityType.icon
  const isStageChange = entry.type === 'stage_change'

  return (
    <li
      className="group relative grid grid-cols-[32px_1fr_auto] gap-3 py-3"
      aria-label={isStageChange ? entry.description : `${activityType.label}: ${entry.description}`}
    >
      <span
        className="relative grid size-8 place-items-center rounded-full shadow-[0_0_0_3px_var(--color-panel)]"
        style={{ background: activityType.tint, color: activityType.text }}
      >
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
          {activityType.label}, {dateTime(entry.occurred_at)}
          {showDeal && entry.on.kind === 'deal' && (
            <span className="ml-3">
              On deal: <Link to={`/deals/${entry.on.id}`}>{entry.on.name}</Link>
            </span>
          )}
        </p>
        {entry.follow_up_date && <FollowUp entry={entry} date={entry.follow_up_date} />}
      </div>
      {!isStageChange && <EntryActions entry={entry} onEdit={onEdit} onDelete={onDelete} />}
    </li>
  )
}

function FollowUp({ entry, date }: { entry: TimelineEntry; date: string }) {
  const markDone = useMarkDone()

  return (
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
      <span>Follow-up {dateShort(date)}</span>
      {entry.follow_up_state && <FollowUpState state={entry.follow_up_state} date={date} />}
    </div>
  )
}

function EntryActions({ entry, onEdit, onDelete }: { entry: TimelineEntry; onEdit: () => void; onDelete: () => void }) {
  const typeName = ACTIVITY_TYPES[entry.type].label.toLowerCase()

  return (
    <div className="flex items-start gap-0.5 pt-0.5">
      <Tooltip label="Edit">
        <Button variant="quiet" size="icon" aria-label={`Edit ${typeName}: ${entry.description}`} onClick={onEdit}>
          <Pencil className="size-4" aria-hidden />
        </Button>
      </Tooltip>
      <Tooltip label="Delete">
        <Button
          variant="quiet"
          size="icon"
          aria-label={`Delete ${typeName}: ${entry.description}`}
          onClick={onDelete}
          className="hover:text-raspberry-text"
        >
          <Trash className="size-4" aria-hidden />
        </Button>
      </Tooltip>
    </div>
  )
}

type FollowUpStateName = NonNullable<TimelineEntry['follow_up_state']>

const FOLLOW_UP_STATE_STYLES: Record<FollowUpStateName, string> = {
  overdue: 'bg-raspberry-tint text-raspberry-text',
  upcoming: 'bg-sea-tint text-sea-text',
  later: 'bg-page text-muted',
  done: 'bg-page text-muted',
}

function followUpStateLabel(state: FollowUpStateName, date: string) {
  switch (state) {
    case 'done':
      return 'Done'
    case 'overdue':
      return daysAway(date)
    case 'upcoming':
      return `Upcoming, ${daysAway(date).toLowerCase()}`
    case 'later':
      return 'Upcoming'
  }
}

function FollowUpState({ state, date }: { state: FollowUpStateName; date: string }) {
  return (
    <span className={cn('rounded-full px-2 text-[12px] leading-[20px] font-semibold', FOLLOW_UP_STATE_STYLES[state])}>
      {followUpStateLabel(state, date)}
    </span>
  )
}

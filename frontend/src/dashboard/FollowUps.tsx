import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { recordPath, useMarkDone } from '@/activities/api'
import { Checkbox } from '@/components/ui/checkbox'
import { dueLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Dashboard, FollowUp } from './api'

/** Overdue follow-ups first, oldest first, then upcoming ones, soonest first. Ticking one takes it off. */
export function FollowUps({ followUps, now = new Date() }: { followUps: Dashboard['follow_ups']; now?: Date }) {
  const markDone = useMarkDone()
  // A ticked follow-up leaves the list at once, before the dashboard reloads.
  const [ticked, setTicked] = useState<number[]>([])
  const items = [...followUps.overdue, ...followUps.upcoming].filter((item) => !ticked.includes(item.id))

  const tick = (item: FollowUp) => {
    setTicked((ids) => [...ids, item.id])
    markDone.mutate(
      { id: item.id, done: true },
      {
        onError: () => {
          setTicked((ids) => ids.filter((id) => id !== item.id))
          toast.error("Couldn't mark the follow-up done. Try again.")
        },
      },
    )
  }

  return (
    <section className="panel flex flex-col" aria-labelledby="follow-ups-title">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="follow-ups-title" className="text-[16px] font-semibold">
          Follow-ups
        </h2>
        <p className="text-[13px] text-muted">
          {followUps.overdue.length} overdue, {followUps.upcoming.length} upcoming
        </p>
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-muted">Nothing due in the next 7 days.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <FollowUpItem key={item.id} item={item} now={now} onTick={() => tick(item)} />
          ))}
        </ul>
      )}
    </section>
  )
}

function FollowUpItem({ item, now, onTick }: { item: FollowUp; now: Date; onTick: () => void }) {
  const overdue = item.follow_up_state === 'overdue'
  const due = dueLabel(item.follow_up_date!, now)
  return (
    <li className="grid grid-cols-[18px_1fr_auto] items-start gap-3 border-t border-line py-2.5 first:border-t-0">
      <Checkbox className="mt-0.5" aria-label={`Mark done: ${item.description}`} onCheckedChange={onTick} />
      <div className="min-w-0">
        <p className="leading-[1.35] font-medium">{item.description}</p>
        <Link to={recordPath(item.on)} className="text-[12.5px]">
          {item.on.name}
        </Link>
      </div>
      <span
        className={cn(
          'rounded-full px-2.5 text-[12px] leading-[20px] font-semibold whitespace-nowrap',
          dueColors(overdue, due),
        )}
      >
        {overdue && <span className="sr-only">Overdue: </span>}
        {due}
      </span>
    </li>
  )
}

/** Overdue in Raspberry, due today in Sea Green, anything later plain. */
function dueColors(overdue: boolean, due: string) {
  if (overdue) return 'bg-raspberry-tint text-raspberry-text'
  if (due === 'Today') return 'bg-sea-tint text-sea-text'
  return 'bg-page text-muted'
}

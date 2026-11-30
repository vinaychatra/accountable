import { Link } from 'react-router'
import { recordPath, type TimelineEntry } from '@/activities/api'
import { StagePill } from '@/components/Pills'
import { ago } from '@/lib/format'
import { ACTIVITY_TYPES } from '@/lib/stages'

/** The 10 latest timeline entries of any kind, in two columns. */
export function RecentActivity({ entries, now = new Date() }: { entries: TimelineEntry[]; now?: Date }) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="recent-title" className="text-[16px] font-semibold">
          Recent activity
        </h2>
        <p className="text-[13px] text-muted">Latest across all deals and contacts</p>
      </div>
      {entries.length === 0 ? (
        <p className="py-6 text-muted">Nothing logged yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-10">
          {entries.map((entry, index) => (
            // The first two entries make the top row of the two columns, so they have no line above.
            <ActivityItem key={entry.id} entry={entry} now={now} topRow={index <= 1} />
          ))}
        </ul>
      )}
    </section>
  )
}

function ActivityItem({ entry, now, topRow }: { entry: TimelineEntry; now: Date; topRow: boolean }) {
  const look = ACTIVITY_TYPES[entry.type]
  const Icon = look.icon
  return (
    <li
      className={`grid grid-cols-[28px_1fr_auto] items-start gap-3 py-[11px] ${topRow ? '' : 'border-t border-line'}`}
    >
      <span className="grid size-7 place-items-center rounded-full" style={{ background: look.tint, color: look.text }}>
        <Icon className="size-3.5" aria-label={look.label} />
      </span>
      <div className="min-w-0">
        {entry.type === 'stage_change' && entry.from_stage && entry.to_stage ? (
          <p className="flex flex-wrap items-center gap-1.5 text-[13.5px]">
            Moved from <StagePill stage={entry.from_stage} /> to <StagePill stage={entry.to_stage} />
          </p>
        ) : (
          <p className="text-[13.5px]">{entry.description}</p>
        )}
        <Link to={recordPath(entry.on)} className="text-[12.5px]">
          {entry.on.name}
        </Link>
      </div>
      <span className="text-[12px] whitespace-nowrap text-muted">{ago(entry.occurred_at, now)}</span>
    </li>
  )
}

import { Calendar } from 'lucide-react'
import { LateTag } from '@/components/Pills'
import type { Deal } from '@/deals/api'
import { date, initials, money } from '@/lib/format'
import { STAGES } from '@/lib/stages'
import { cn } from '@/lib/utils'

/** A card in an open column: value, main contact, name, organization, probability and close date. */
export function DealCard({ deal, lifted = false }: { deal: Deal; lifted?: boolean }) {
  const look = STAGES[deal.stage]
  return (
    <div
      className={cn(
        'rounded-card bg-panel px-3.5 py-3 shadow-card',
        lifted && 'rotate-[-1.5deg] cursor-grabbing bg-raised shadow-lift',
        deal.is_late && 'bg-late-card',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="num text-[17px] font-semibold tracking-[-0.03em]">{money(deal.value)}</span>
        {deal.contact && (
          <span
            title={deal.contact.name}
            className="grid size-6 shrink-0 place-items-center rounded-full bg-midnight-tint text-[10px] font-bold"
          >
            {initials(deal.contact.name)}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[14px] leading-[1.3] font-semibold">{deal.name}</p>
      {deal.organization && <p className="text-[12.5px] text-muted">{deal.organization.name}</p>}
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-2.5" title="Probability of close">
        <div className="h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full" style={{ width: `${deal.probability}%`, background: look.fill }} />
        </div>
        <span className="num text-[12px] text-muted">{deal.probability}%</span>
      </div>
      {(deal.close_date || deal.is_late) && (
        <div className="mt-2.5 flex items-center justify-between text-[12px] text-muted">
          {deal.close_date && (
            <span
              className={cn('inline-flex items-center gap-1.5', deal.is_late && 'font-semibold text-raspberry-text')}
            >
              <Calendar className="size-3.5" aria-hidden />
              {date(deal.close_date)}
            </span>
          )}
          {deal.is_late && <LateTag />}
        </div>
      )}
    </div>
  )
}

import { Calendar } from 'lucide-react'
import { LateTag } from '@/components/Pills'
import type { Deal } from '@/deals/api'
import { date, dateShort, initials, money } from '@/lib/format'
import { STAGES } from '@/lib/stages'
import { cn } from '@/lib/utils'

/** A card in an open column: value, main contact, name, organization, probability and close date. */
export function DealCard({ deal, lifted = false }: { deal: Deal; lifted?: boolean }) {
  const look = STAGES[deal.stage]
  return (
    <div
      className={cn(
        'rounded-card bg-white px-3.5 py-3 shadow-card',
        deal.is_late && 'bg-late-card',
        lifted && 'rotate-[-1.5deg] cursor-grabbing shadow-lift',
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
            <span className={cn('inline-flex items-center gap-1.5', deal.is_late && 'font-semibold text-raspberry-text')}>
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

/** A compact row in the Won or Lost panel: name, organization, when it closed, and value. */
export function ClosedRow({ deal, lifted = false }: { deal: Deal; lifted?: boolean }) {
  return (
    <div className={cn('py-2.5', lifted && 'rounded-card bg-white px-3.5 shadow-lift')}>
      <p className="text-[13.5px] leading-[1.3] font-semibold">{deal.name}</p>
      {deal.organization && <p className="truncate text-[12px] text-muted">{deal.organization.name}</p>}
      <div className="mt-0.5 flex items-baseline justify-between gap-1.5">
        <span className="text-[12px] whitespace-nowrap text-muted">
          {deal.stage === 'won' ? 'Won' : 'Lost'} {deal.close_date && dateShort(deal.close_date)}
        </span>
        <span className="num text-[13px] font-semibold">{money(deal.value)}</span>
      </div>
    </div>
  )
}

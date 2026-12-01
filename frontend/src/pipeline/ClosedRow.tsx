import type { Deal } from '@/deals/api'
import { dateShort, money } from '@/lib/format'
import { cn } from '@/lib/utils'

/** A compact row in the Won or Lost panel: name, organization, when it closed, and value. */
export function ClosedRow({ deal, lifted = false }: { deal: Deal; lifted?: boolean }) {
  return (
    <div className={cn('py-2.5', lifted && 'rounded-card bg-raised px-3.5 shadow-lift')}>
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

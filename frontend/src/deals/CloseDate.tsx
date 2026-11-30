import { LateTag } from '@/components/Pills'
import { date } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Deal } from './api'

/** The close date, in Raspberry with a Late tag when an open deal is past it. */
export function CloseDate({ deal }: { deal: Deal }) {
  if (!deal.close_date) return null
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn('num', deal.is_late && 'font-semibold text-raspberry-text')}>{date(deal.close_date)}</span>
      {deal.is_late && <LateTag />}
    </span>
  )
}

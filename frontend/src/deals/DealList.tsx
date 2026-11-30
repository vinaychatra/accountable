import { Link } from 'react-router'
import { StagePill } from '@/components/Pills'
import { money } from '@/lib/format'
import type { Deal } from './api'
import { CloseDate } from './CloseDate'

/** The deals listed in a side panel on a contact's or an organization's page. */
export function DealList({ deals }: { deals: Deal[] }) {
  if (deals.length === 0) return <p className="py-4 text-muted">No deals yet.</p>
  return (
    <ul>
      {deals.map((deal) => (
        <li
          key={deal.id}
          className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-t border-line py-2.5 first:border-t-0"
        >
          <Link to={`/deals/${deal.id}`} className="font-semibold text-ink">
            {deal.name}
          </Link>
          <span className="num text-right font-semibold">{money(deal.value)}</span>
          <span className="flex items-center gap-3">
            <StagePill stage={deal.stage} />
            <span className="text-[12.5px]">
              <CloseDate deal={deal} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

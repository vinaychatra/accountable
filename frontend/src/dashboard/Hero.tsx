import { format, subMonths } from 'date-fns'
import { money, plural } from '@/lib/format'
import type { Dashboard } from './api'
import { RevenueChart } from './RevenueChart'

/** This month's revenue as one large figure, beside the revenue line for the last 6 months. */
export function Hero({ dashboard, now = new Date() }: { dashboard: Dashboard; now?: Date }) {
  const headline = dashboard.headline
  const lastMonth = format(subMonths(now, 1), 'MMMM')
  const thisMonth = format(now, 'MMMM')
  const caption =
    (headline.won_this_month === 0 ? 'No deals won yet. ' : `From ${plural(headline.won_this_month, 'deal')}. `) +
    `${lastMonth} brought in ${money(headline.revenue_last_month)} from ${plural(headline.won_last_month, 'deal')}.`

  return (
    <section
      className="panel grid grid-cols-[400px_1fr] gap-10 rounded-hero px-8 pt-[30px] pb-6"
      aria-label="This month"
    >
      <div>
        <p className="text-[13px] text-muted">{format(now, 'EEEE, MMM d, yyyy')}</p>
        <p className="mt-1.5 mb-[18px] font-serif text-[40px] leading-[1.05] tracking-[-0.01em]">{thisMonth} so far</p>
        <p className="num text-[60px] leading-none font-semibold tracking-[-0.045em]" data-testid="revenue-this-month">
          {money(headline.revenue_this_month)}
          <small className="ml-2 font-sans text-[14px] font-medium tracking-normal text-muted">USD won</small>
        </p>
        <p className="mt-2.5 text-muted">{caption}</p>
        <dl className="mt-[30px] grid grid-cols-[repeat(3,auto)] justify-start gap-x-[26px]">
          <HeadlineFigure
            label="Open pipeline"
            value={money(headline.open_value)}
            note={plural(headline.open_count, 'open deal')}
            currency
            testId="open-pipeline"
          />
          <HeadlineFigure
            label="Expected revenue"
            value={money(headline.open_expected)}
            note="From open deals"
            currency
            testId="expected-revenue"
          />
          <HeadlineFigure
            label="Deals won"
            value={String(headline.won_this_month)}
            note={`In ${thisMonth}`}
            testId="deals-won"
          />
        </dl>
      </div>
      <div className="min-w-0">
        <div className="mb-1.5 flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold">Revenue won</h2>
          <span className="text-[13px] text-muted">Last 6 months, by close date</span>
        </div>
        <RevenueChart months={dashboard.months} />
      </div>
    </section>
  )
}

function HeadlineFigure({
  label,
  value,
  note,
  currency = false,
  testId,
}: {
  label: string
  value: string
  note: string
  currency?: boolean
  testId: string
}) {
  return (
    <div>
      <dt className="text-[12.5px] text-muted">{label}</dt>
      <dd className="num mt-0.5 text-[19px] font-semibold tracking-[-0.02em]" data-testid={testId}>
        {value}
        {currency && <small className="ml-1 font-sans text-[11px] font-medium tracking-normal text-muted">USD</small>}
      </dd>
      <dd className="text-[12px] text-muted">{note}</dd>
    </div>
  )
}

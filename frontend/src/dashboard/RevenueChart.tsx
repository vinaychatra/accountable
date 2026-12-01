import { Area, AreaChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import { money, monthLabel, moneyShort, plural } from '@/lib/format'
import type { Dashboard } from './api'
import { ChartTip, HiddenTable } from './ChartTip'
import { useSize } from './useSize'

const SEA = 'var(--color-sea)'
const AXIS = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'Instrument Sans' }

type Month = Dashboard['months'][number] & { label: string }

/** Revenue won by month, for the last 6 months: one Sea Green line with a faint fill under it. */
export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const data: Month[] = months.map((m) => ({ ...m, label: monthLabel(m.month) }))
  const last = data.length - 1

  return (
    <figure className="relative m-0 h-[268px]" aria-label="Revenue won by month, last 6 months">
      <div ref={ref} className="absolute inset-0" data-testid="revenue-chart">
        {width > 0 && height > 0 && (
          <AreaChart width={width} height={height} data={data} margin={{ top: 20, right: 80, bottom: 4, left: 0 }}>
            <defs>
              <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={SEA} stopOpacity={0.22} />
                <stop offset="1" stopColor={SEA} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-grid)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS} dy={8} />
            <YAxis tickFormatter={moneyShort} axisLine={false} tickLine={false} tick={AXIS} width={52} tickCount={4} />
            <Tooltip
              cursor={{ stroke: 'var(--color-muted)', strokeOpacity: 0.35 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const month = active ? (payload?.[0]?.payload as Month | undefined) : undefined
                return month ? (
                  <ChartTip title={monthLabel(month.month, 'long')}>
                    <span className="num font-semibold">{money(month.revenue)}</span> won from{' '}
                    {plural(month.won, 'deal')}
                  </ChartTip>
                ) : null
              }}
            />
            <Area
              type="linear"
              dataKey="revenue"
              stroke={SEA}
              strokeWidth={2.5}
              fill="url(#revenue-fill)"
              dot={{ r: 4, fill: SEA, stroke: 'var(--color-panel)', strokeWidth: 2 }}
              activeDot={{ r: 6, fill: SEA, stroke: 'var(--color-panel)', strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="revenue"
                content={({ x, y, index, value }) =>
                  index === last ? (
                    <text
                      x={Number(x) + 12}
                      y={Number(y) + 4}
                      className="num"
                      fontSize={13}
                      fontWeight={600}
                      fill="var(--color-ink)"
                    >
                      {money(Number(value))}
                    </text>
                  ) : null
                }
              />
            </Area>
          </AreaChart>
        )}
      </div>
      <HiddenTable
        caption="Revenue won by month"
        headers={['Month', 'Revenue won', 'Deals won']}
        rows={data.map((m) => [monthLabel(m.month, 'long'), money(m.revenue), m.won])}
      />
    </figure>
  )
}

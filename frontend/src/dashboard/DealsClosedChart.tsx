import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { monthLabel, plural } from '@/lib/format'
import type { Dashboard } from './api'
import { ChartTip, HiddenTable } from './ChartTip'
import { useSize } from './useSize'

const WON = 'var(--color-won)'
const LOST = 'var(--color-slate)'
const AXIS = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'Instrument Sans' }

type Month = Dashboard['months'][number] & { label: string }
type SegmentProps = { x?: number; y?: number; width?: number; height?: number; fill?: string; payload?: Month }

/** A bar segment with 4 px rounding on its top end only, and only when it's the top of the stack. */
function stackSegment(part: 'won' | 'lost') {
  return function Segment({ x = 0, y = 0, width = 0, height = 0, fill, payload }: SegmentProps) {
    if (height <= 0 || !payload) return <g />
    const onTop = part === 'lost' || payload.lost === 0
    // A 2 px gap between won and lost, cut from the top of the won part.
    const gap = part === 'won' && payload.lost > 0 ? 2 : 0
    const segmentHeight = height - gap
    const top = y + gap
    const bottom = top + segmentHeight
    const radius = onTop ? Math.min(4, segmentHeight, width / 2) : 0
    const right = x + width
    const outline = `M${x},${bottom} V${top + radius} Q${x},${top} ${x + radius},${top} H${right - radius} Q${right},${top} ${right},${top + radius} V${bottom} Z`
    return <path d={outline} fill={fill} />
  }
}

/** Deals closed by month: won on the baseline in Midnight, lost on top in slate. */
export function DealsClosedChart({ months }: { months: Dashboard['months'] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const data: Month[] = months.map((m) => ({ ...m, label: monthLabel(m.month) }))
  // The axis stops at the busiest month, as in the mockup, rather than rounding up to an empty band.
  const top = Math.max(1, ...data.map((m) => m.won + m.lost))
  const ticks = top <= 8 ? Array.from({ length: top + 1 }, (_, i) => i) : undefined

  return (
    <figure
      className="relative m-0 flex min-h-[200px] flex-1 flex-col"
      aria-label="Deals won and lost by month, last 6 months"
    >
      <div ref={ref} className="absolute inset-0" data-testid="closed-chart">
        {width > 0 && height > 0 && (
          <BarChart
            width={width}
            height={height}
            data={data}
            margin={{ top: 14, right: 8, bottom: 4, left: 0 }}
            barCategoryGap="30%"
          >
            <CartesianGrid vertical={false} stroke="var(--color-grid)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS} dy={8} />
            <YAxis
              domain={[0, top]}
              ticks={ticks}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={AXIS}
              width={28}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-page)', stroke: 'var(--color-mist)' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const month = active ? (payload?.[0]?.payload as Month | undefined) : undefined
                return month ? (
                  <ChartTip title={monthLabel(month.month, 'long')}>
                    {plural(month.won, 'deal')} won, {month.lost} lost
                  </ChartTip>
                ) : null
              }}
            />
            <Bar
              dataKey="won"
              name="Won"
              stackId="closed"
              fill={WON}
              maxBarSize={24}
              shape={stackSegment('won')}
              isAnimationActive={false}
            />
            <Bar
              dataKey="lost"
              name="Lost"
              stackId="closed"
              fill={LOST}
              maxBarSize={24}
              shape={stackSegment('lost')}
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </div>
      <HiddenTable
        caption="Deals won and lost by month"
        headers={['Month', 'Won', 'Lost']}
        rows={data.map((m) => [monthLabel(m.month, 'long'), m.won, m.lost])}
      />
    </figure>
  )
}

export function ClosedLegend() {
  return (
    <div className="flex gap-4 text-[12px] text-muted" aria-hidden>
      <span className="inline-flex items-center gap-1.5">
        <i className="inline-block size-2.5 rounded-[3px]" style={{ background: WON }} />
        Won
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="inline-block size-2.5 rounded-[3px]" style={{ background: LOST }} />
        Lost
      </span>
    </div>
  )
}

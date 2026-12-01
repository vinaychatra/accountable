import { Cell, Funnel as FunnelShape, FunnelChart, LabelList, Tooltip } from 'recharts'
import { money, plural } from '@/lib/format'
import { STAGES } from '@/lib/stages'
import type { Dashboard } from './api'
import { ChartTip, HiddenTable } from './ChartTip'
import { useSize } from './useSize'

type Step = Dashboard['funnel'][number] & { fill: string }

/**
 * The sales funnel: the value that reached each stage, New to Won. Each band narrows to the
 * next stage's value. The bands take the left half; the words sit beside them on the right.
 */
export function Funnel({ steps }: { steps: Dashboard['funnel'] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const data: Step[] = steps.map((step) => ({ ...step, fill: STAGES[step.stage].fill }))
  const bandsWidth = Math.round(width * 0.5)
  const labelsLeft = bandsWidth + 18

  return (
    <figure
      className="relative m-0 flex min-h-[260px] flex-1 flex-col"
      aria-label="Sales funnel: the value that reached each stage"
    >
      <div ref={ref} className="absolute inset-0" data-testid="funnel">
        {width > 0 && height > 0 && (
          <FunnelChart width={width} height={height} margin={{ top: 0, right: width - bandsWidth, bottom: 0, left: 0 }}>
            <Tooltip
              isAnimationActive={false}
              content={({ active, payload }) => {
                const step = active ? (payload?.[0]?.payload as Step | undefined) : undefined
                return step ? (
                  <ChartTip title={step.label}>
                    <span className="num font-semibold">{money(step.value)}</span> from {plural(step.count, 'deal')}
                  </ChartTip>
                ) : null
              }}
            />
            <FunnelShape
              dataKey="value"
              data={data}
              isAnimationActive={false}
              lastShapeType="rectangle"
              stroke="var(--color-panel)"
              strokeWidth={2}
            >
              {data.map((step) => (
                <Cell key={step.stage} fill={step.fill} />
              ))}
              <LabelList
                dataKey="value"
                content={({ y, height: bandHeight, index }) => {
                  const step = data[Number(index)]
                  if (!step) return null
                  const middle = Number(y) + Number(bandHeight) / 2
                  return (
                    <g>
                      <text x={labelsLeft} y={middle - 5} fontSize={13.5} fontWeight={600} fill="var(--color-ink)">
                        {step.label}
                      </text>
                      <text
                        x={width}
                        y={middle - 5}
                        textAnchor="end"
                        className="num"
                        fontSize={13.5}
                        fontWeight={600}
                        fill="var(--color-ink)"
                      >
                        {money(step.value)}
                      </text>
                      <text x={labelsLeft} y={middle + 13} fontSize={12} fill="var(--color-muted)">
                        {plural(step.count, 'deal')}
                      </text>
                      <text x={width} y={middle + 13} textAnchor="end" fontSize={12} fill="var(--color-muted)">
                        {step.share === null ? 'All deals' : `${step.share}% carried on`}
                      </text>
                    </g>
                  )
                }}
              />
            </FunnelShape>
          </FunnelChart>
        )}
      </div>
      <HiddenTable
        caption="Value that reached each stage"
        headers={['Stage', 'Value', 'Deals', 'Carried on from the stage before']}
        rows={data.map((s) => [s.label, money(s.value), s.count, s.share === null ? 'All deals' : `${s.share}%`])}
      />
    </figure>
  )
}

import { CircleExclamationPoint } from 'lucide-react'
import { type Look, STAGES, type StageKey, STATUSES, type Status } from '@/lib/stages'
import { cn } from '@/lib/utils'

/** A rounded label: a 15% tint of the color, with its darker text shade. */
export function Pill({ look, dot = true, className }: { look: Look; dot?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 text-[12px] leading-[20px] font-semibold whitespace-nowrap',
        className,
      )}
      style={{ background: look.tint, color: look.text }}
    >
      {dot && <span className="size-[7px] rounded-full" style={{ background: look.fill }} aria-hidden />}
      {look.label}
    </span>
  )
}

export function StagePill({ stage }: { stage: StageKey }) {
  return <Pill look={STAGES[stage]} />
}

export function StatusPill({ status }: { status: Status }) {
  return <Pill look={STATUSES[status]} />
}

/** Marks an open deal whose close date has passed. Raspberry means "look at this". */
export function LateTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-raspberry-tint px-2 text-[12px] leading-[20px] font-semibold text-raspberry-text">
      <CircleExclamationPoint className="size-3" aria-hidden />
      Late
    </span>
  )
}

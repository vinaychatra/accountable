import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import type { Deal } from '@/deals/api'
import { money } from '@/lib/format'
import { STAGES } from '@/lib/stages'
import { cn } from '@/lib/utils'
import type { BoardColumn } from './board'
import { ClosedRow } from './ClosedRow'
import { DealCard } from './DealCard'

type Props = {
  column: BoardColumn
  /** The cards to show: the board's, or the moving copy while a card is dragged. */
  deals: Deal[]
  onAdd: () => void
}

/** One stage: a tinted header bar with its totals, then its cards, or a panel of rows for Won and Lost. */
export function Column({ column, deals, onAdd }: Props) {
  const look = STAGES[column.stage]
  const { setNodeRef, isOver } = useDroppable({ id: column.stage })

  return (
    <section className="flex min-h-0 flex-col" aria-label={column.label}>
      <div
        className="flex items-center gap-2 rounded-card py-2 pr-2 pl-3"
        style={{ background: look.tint, color: look.text }}
      >
        <span className="size-[9px] rounded-full" style={{ background: look.fill }} aria-hidden />
        <h2 className="font-semibold">{column.label}</h2>
        <span className="num text-[12px] font-semibold opacity-85" aria-label={`${column.count} deals`}>
          {column.count}
        </span>
        <Tooltip label={`Add deal in ${column.label}`}>
          <Button
            variant="quiet"
            size="icon"
            aria-label={`Add deal in ${column.label}`}
            onClick={onAdd}
            className="ml-auto size-[26px] text-inherit hover:bg-white/70 hover:text-inherit"
          >
            <Plus className="size-4" aria-hidden />
          </Button>
        </Tooltip>
      </div>
      <div className="grid gap-px px-1 pt-2.5 pb-2.5" data-testid={`totals-${column.stage}`}>
        <span className="num text-[15px] font-semibold">{money(column.value)}</span>
        <span className="text-[12px] whitespace-nowrap text-muted">
          Expected <span className="num font-semibold text-ink">{money(column.expected)}</span>
        </span>
      </div>
      <SortableContext id={column.stage} items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            'min-h-24 flex-1 overflow-y-auto [scrollbar-width:thin]',
            column.open
              ? '-mx-[3px] grid content-start gap-2.5 px-[3px] pt-0.5 pb-1.5'
              : 'rounded-[14px] bg-white px-3.5 py-1 shadow-panel [&>*+*]:shadow-[0_-1px_0_var(--color-line)]',
            isOver && deals.length === 0 && 'rounded-card bg-white/60',
          )}
        >
          {deals.map((deal) => (
            <SortableDeal key={deal.id} deal={deal} open={column.open} />
          ))}
        </div>
      </SortableContext>
    </section>
  )
}

/**
 * A card that drags and opens its deal. The article is the sortable item that moves; the button
 * inside it is what takes focus, the pointer and the keyboard.
 */
function SortableDeal({ deal, open }: { deal: Deal; open: boolean }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
  const look = STAGES[deal.stage]

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter') navigate(`/deals/${deal.id}`)
    else listeners?.onKeyDown?.(event)
  }

  return (
    <article ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onClick={() => navigate(`/deals/${deal.id}`)}
        aria-label={deal.name}
        className={cn('cursor-grab outline-offset-2 touch-none', open && 'rounded-card', isDragging && 'relative')}
      >
        {/* Where the card will land: a tinted slot the card's own size. */}
        {isDragging && (
          <div
            className={cn('absolute inset-0', open ? 'rounded-card' : 'rounded-[6px]')}
            style={{ background: look.tint }}
            aria-hidden
          />
        )}
        <div className={cn(isDragging && 'invisible')}>
          {open ? <DealCard deal={deal} /> : <ClosedRow deal={deal} />}
        </div>
      </div>
    </article>
  )
}

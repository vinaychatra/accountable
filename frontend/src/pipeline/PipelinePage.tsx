import {
  type Announcements,
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  getFirstCollision,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import type { Deal } from '@/deals/api'
import { DealForm } from '@/deals/DealForm'
import { money, todayIso } from '@/lib/format'
import { STAGE_ORDER, STAGES, type StageKey, useMeta } from '@/lib/stages'
import { usePipeline, useMoveDeal } from './api'
import { type Board, moveCard, neighbours, placeOf } from './board'
import { Column } from './Column'
import { ClosedRow } from './ClosedRow'
import { DealCard } from './DealCard'

type Cards = Record<StageKey, Deal[]>

const cardsOf = (board: Board): Cards =>
  Object.fromEntries(board.columns.map((column) => [column.stage, column.deals])) as Cards

const isStage = (id: UniqueIdentifier): id is StageKey => STAGE_ORDER.includes(id as StageKey)

function stageOf(cards: Cards, id: UniqueIdentifier): StageKey | undefined {
  if (isStage(id)) return id
  return STAGE_ORDER.find((stage) => cards[stage].some((deal) => deal.id === id))
}

export function PipelinePage() {
  const { data: board } = usePipeline()
  const { data: meta } = useMeta()
  const move = useMoveDeal()
  const [adding, setAdding] = useState<StageKey | null>(null)
  // While a card is dragged, the board works on its own copy, so refetches don't move cards under the pointer.
  const [dragging, setDragging] = useState<{ id: number; cards: Cards } | null>(null)
  const lastOver = useRef<UniqueIdentifier | null>(null)
  const cardsNow = useRef<Cards | null>(null)

  const sensors = useSensors(
    // A card starts moving after 6 px, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnKeyboardCoordinates(cardsNow),
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const cards = dragging?.cards ?? (board ? cardsOf(board) : null)
  cardsNow.current = cards

  // Over a column, prefer the card nearest the pointer; over an empty column or the space below
  // the last card, the column itself. Works for the keyboard too, where there's no pointer.
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointer = pointerWithin(args)
      const hits = pointer.length > 0 ? pointer : rectIntersection(args)
      let overId = getFirstCollision(hits, 'id')
      if (overId != null && cards && isStage(overId) && cards[overId].length > 0) {
        const inColumn = cards[overId].map((deal) => deal.id)
        const nearest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((container) => inColumn.includes(container.id as number)),
        })
        overId = nearest[0]?.id ?? overId
      }
      if (overId != null) lastOver.current = overId
      return lastOver.current != null ? [{ id: lastOver.current }] : []
    },
    [cards],
  )

  const dealName = (id: UniqueIdentifier) =>
    board?.columns.flatMap((column) => column.deals).find((deal) => deal.id === id)?.name ?? 'the deal'

  const announcements: Announcements = useMemo(
    () => ({
      onDragStart: ({ active }) => `Picked up ${dealName(active.id)}.`,
      onDragOver: ({ active, over }) => {
        if (!over || !dragging) return undefined
        const stage = stageOf(dragging.cards, over.id)
        if (!stage) return undefined
        const list = dragging.cards[stage]
        const overIndex = list.findIndex((deal) => deal.id === over.id)
        const activeIndex = list.findIndex((deal) => deal.id === active.id)
        const position = overIndex >= 0 ? overIndex + 1 : activeIndex >= 0 ? activeIndex + 1 : list.length + 1
        const total = list.length + (activeIndex >= 0 ? 0 : 1)
        return `Moved into ${STAGES[stage].label}, position ${position} of ${total}.`
      },
      onDragEnd: ({ active, over }) => {
        const stage = over && dragging ? stageOf(dragging.cards, over.id) : undefined
        return stage ? `Dropped ${dealName(active.id)} in ${STAGES[stage].label}.` : `${dealName(active.id)} went back where it was.`
      },
      onDragCancel: ({ active }) => `Cancelled. ${dealName(active.id)} went back where it was.`,
    }),
    [board, dragging],
  )

  // The lifted card lets the pointer through (see DragOverlay), so the grabbing cursor is set on the page.
  const isDragging = dragging !== null
  useEffect(() => {
    if (!isDragging) return
    document.documentElement.classList.add('dragging-card')
    return () => document.documentElement.classList.remove('dragging-card')
  }, [isDragging])

  if (!board || !meta || !cards) return <PipelineSkeleton />

  const onDragStart = ({ active }: DragStartEvent) => {
    lastOver.current = null
    setDragging({ id: active.id as number, cards: cardsOf(board) })
  }

  // Moving over another column puts the card in it straight away, where the pointer is.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !dragging) return
    const from = stageOf(dragging.cards, active.id)
    const to = stageOf(dragging.cards, over.id)
    if (!from || !to || from === to) return
    setDragging((current) => {
      if (!current) return current
      const source = current.cards[from]
      const target = current.cards[to]
      const card = source.find((deal) => deal.id === active.id)!
      let index = target.length
      if (!isStage(over.id)) {
        const overIndex = target.findIndex((deal) => deal.id === over.id)
        const below =
          active.rect.current.translated !== null &&
          active.rect.current.translated.top > over.rect.top + over.rect.height / 2
        index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length
      }
      return {
        ...current,
        cards: {
          ...current.cards,
          [from]: source.filter((deal) => deal.id !== active.id),
          [to]: [...target.slice(0, index), card, ...target.slice(index)],
        },
      }
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = dragging
    setDragging(null)
    if (!over || !current) return
    const stage = stageOf(current.cards, active.id)
    if (!stage) return
    let list = current.cards[stage]
    const from = list.findIndex((deal) => deal.id === active.id)
    const to = list.findIndex((deal) => deal.id === over.id)
    if (to >= 0 && from !== to) list = arrayMove(list, from, to)
    const index = list.findIndex((deal) => deal.id === active.id)

    const before = placeOf(board, active.id as number)
    if (before && before.stage === stage && before.index === index) return
    const next = moveCard(board, active.id as number, stage, index, meta.stages, todayIso())
    move.mutate({ dealId: active.id as number, ...neighbours(next, active.id as number), next })
  }

  const lifted = dragging ? board.columns.flatMap((column) => column.deals).find((deal) => deal.id === dragging.id) : undefined

  return (
    <div className="flex h-[calc(100vh-132px)] min-h-[560px] flex-col">
      <PageHeader title="Pipeline" subtitle="Drag a card to change its stage or its place">
        <div className="mr-2 flex items-end gap-9">
          <Figure label="Open pipeline" value={money(board.board.value)} currency testId="board-value" />
          <Figure label="Expected revenue" value={money(board.board.expected)} currency testId="board-expected" />
          <Figure label="Open deals" value={String(board.board.count)} testId="board-count" />
        </div>
      </PageHeader>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'To move a deal, press space to pick it up. Use the arrow keys to move it, then press space again to drop it, or escape to cancel. Press enter to open the deal.',
          },
        }}
      >
        <div className="grid min-h-0 flex-1 grid-cols-[repeat(4,minmax(0,1.3fr))_repeat(2,minmax(0,1fr))] gap-3.5" aria-label="Deals by stage">
          {board.columns.map((column) => (
            <Column key={column.stage} column={column} deals={cards[column.stage]} onAdd={() => setAdding(column.stage)} />
          ))}
        </div>
        {/* The lifted card never takes the pointer. It stays on screen while it animates into place after a drop,
            and would otherwise swallow a click meant for the card under it, so the next drag wouldn't start. */}
        <DragOverlay dropAnimation={{ duration: 160, easing: 'ease-out' }} style={{ pointerEvents: 'none' }}>
          {lifted &&
            (STAGE_ORDER.indexOf(stageOf(cards, lifted.id) ?? lifted.stage) < 4 ? (
              <DealCard deal={lifted} lifted />
            ) : (
              <ClosedRow deal={lifted} lifted />
            ))}
        </DragOverlay>
      </DndContext>
      <DealForm
        open={adding !== null}
        initial={adding ? { stage: adding } : undefined}
        onOpenChange={(open) => !open && setAdding(null)}
      />
    </div>
  )
}

function Figure({ label, value, currency = false, testId }: { label: string; value: string; currency?: boolean; testId: string }) {
  return (
    <div className="grid">
      <span className="text-[12.5px] text-muted">{label}</span>
      <span className="num text-[22px] leading-[1.2] font-semibold tracking-[-0.03em]" data-testid={testId}>
        {value}
        {currency && <small className="ml-1.5 font-sans text-[11.5px] font-medium tracking-normal text-muted">USD</small>}
      </span>
    </div>
  )
}

function PipelineSkeleton() {
  return (
    <div className="flex h-[calc(100vh-132px)] flex-col" aria-busy="true" aria-label="Loading">
      <PageHeader title="Pipeline" />
      <div className="grid flex-1 grid-cols-[repeat(4,minmax(0,1.3fr))_repeat(2,minmax(0,1fr))] gap-3.5">
        {STAGE_ORDER.map((stage) => (
          <div key={stage} className="space-y-2.5">
            <Skeleton className="h-10 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Keyboard moves: up and down move within a column, as dnd-kit's sortable lists do. Left and right
 * move to the top of the next column, which the built-in version, made for a single list, doesn't.
 */
function columnKeyboardCoordinates(cards: { current: Cards | null }): KeyboardCoordinateGetter {
  return (event, args) => {
    if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return sortableKeyboardCoordinates(event, args)
    event.preventDefault()
    const { active, over, droppableRects } = args.context
    if (!active || !cards.current) return undefined
    const current = stageOf(cards.current, over?.id ?? active.id)
    if (!current) return undefined
    const next = STAGE_ORDER[STAGE_ORDER.indexOf(current) + (event.code === 'ArrowRight' ? 1 : -1)]
    const rect = next ? droppableRects.get(next) : undefined
    return rect ? { x: rect.left + 3, y: rect.top + 2 } : undefined
  }
}

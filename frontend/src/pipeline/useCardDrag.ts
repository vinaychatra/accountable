import {
  type Active,
  type Announcements,
  closestCenter,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  getFirstCollision,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  type Over,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Deal } from '@/deals/api'
import { STAGE_ORDER, STAGES, type StageKey } from '@/lib/stages'
import type { Board } from './board'

type Cards = Record<StageKey, Deal[]>

/** Where a card was dropped: its column and its index in that column's final order. */
export type Drop = { dealId: number; stage: StageKey; index: number }

const SCREEN_READER_INSTRUCTIONS =
  'To move a deal, press space to pick it up. Use the arrow keys to move it, then press space again to drop it, or escape to cancel. Press enter to open the deal.'

/**
 * Dragging cards on the board, with the pointer or the keyboard. Returns the cards to show in each
 * column, the lifted card, and the props for dnd-kit's DndContext. A drop is handed to `onDrop`.
 */
export function useCardDrag(board: Board | undefined, onDrop: (drop: Drop) => void) {
  // While a card is dragged, the board works on its own copy, so refetches don't move cards under the pointer.
  const [dragging, setDragging] = useState<{ id: number; cards: Cards } | null>(null)
  const lastOver = useRef<UniqueIdentifier | null>(null)
  const cardsNow = useRef<Cards | null>(null)
  // The keyboard sensor keeps the options it started with, so it reads the latest cards through a ref.
  const keyboardCoordinates: KeyboardCoordinateGetter = useCallback(
    (event, args) => columnKeyboardCoordinates(cardsNow.current)(event, args),
    [],
  )

  const sensors = useSensors(
    // A card starts moving after 6 px, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const cards = dragging?.cards ?? (board ? cardsOf(board) : null)
  useEffect(() => {
    cardsNow.current = cards
  }, [cards])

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
          droppableContainers: args.droppableContainers.filter((container) =>
            inColumn.includes(container.id as number),
          ),
        })
        overId = nearest[0]?.id ?? overId
      }
      if (overId != null) lastOver.current = overId
      return lastOver.current != null ? [{ id: lastOver.current }] : []
    },
    [cards],
  )

  const announcements: Announcements = useMemo(() => {
    const dealName = (id: UniqueIdentifier) => (board && findDeal(board, id)?.name) ?? 'the deal'
    return {
      onDragStart: ({ active }) => `Picked up ${dealName(active.id)}.`,
      onDragOver: ({ active, over }) => {
        if (!over || !dragging) return undefined
        const stage = stageOf(dragging.cards, over.id)
        if (!stage) return undefined
        const { position, total } = positionInColumn(dragging.cards[stage], active.id, over.id)
        return `Moved into ${STAGES[stage].label}, position ${position} of ${total}.`
      },
      onDragEnd: ({ active, over }) => {
        const stage = over && dragging ? stageOf(dragging.cards, over.id) : undefined
        return stage
          ? `Dropped ${dealName(active.id)} in ${STAGES[stage].label}.`
          : `${dealName(active.id)} went back where it was.`
      },
      onDragCancel: ({ active }) => `Cancelled. ${dealName(active.id)} went back where it was.`,
    }
  }, [board, dragging])

  // The lifted card lets the pointer through (see DragOverlay), so the grabbing cursor is set on the page.
  const isDragging = dragging !== null
  useEffect(() => {
    if (!isDragging) return
    document.documentElement.classList.add('dragging-card')
    return () => document.documentElement.classList.remove('dragging-card')
  }, [isDragging])

  const onDragStart = ({ active }: DragStartEvent) => {
    if (!board) return
    lastOver.current = null
    setDragging({ id: active.id as number, cards: cardsOf(board) })
  }

  // Moving over another column puts the card in it straight away, where the pointer is.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !dragging) return
    const from = stageOf(dragging.cards, active.id)
    const to = stageOf(dragging.cards, over.id)
    if (!from || !to || from === to) return
    setDragging((current) => current && { ...current, cards: moveAcrossColumns(current.cards, from, to, active, over) })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = dragging
    setDragging(null)
    if (!over || !current) return
    const stage = stageOf(current.cards, active.id)
    if (!stage) return
    onDrop({ dealId: active.id as number, stage, index: indexAfterDrop(current.cards[stage], active.id, over.id) })
  }

  const liftedDeal = dragging && board ? findDeal(board, dragging.id) : undefined
  const lifted =
    liftedDeal && cards ? { deal: liftedDeal, stage: stageOf(cards, liftedDeal.id) ?? liftedDeal.stage } : undefined

  return {
    cards,
    lifted,
    dndContextProps: {
      sensors,
      collisionDetection,
      onDragStart,
      onDragOver,
      onDragEnd,
      onDragCancel: () => setDragging(null),
      accessibility: { announcements, screenReaderInstructions: { draggable: SCREEN_READER_INSTRUCTIONS } },
    },
  }
}

const cardsOf = (board: Board): Cards =>
  Object.fromEntries(board.columns.map((column) => [column.stage, column.deals])) as Cards

const isStage = (id: UniqueIdentifier): id is StageKey => STAGE_ORDER.includes(id as StageKey)

const findDeal = (board: Board, id: UniqueIdentifier) =>
  board.columns.flatMap((column) => column.deals).find((deal) => deal.id === id)

function stageOf(cards: Cards, id: UniqueIdentifier): StageKey | undefined {
  if (isStage(id)) return id
  return STAGE_ORDER.find((stage) => cards[stage].some((deal) => deal.id === id))
}

/** Takes the active card out of one column and puts it in another, above or below the card it's over. */
function moveAcrossColumns(cards: Cards, from: StageKey, to: StageKey, active: Active, over: Over): Cards {
  const source = cards[from]
  const target = cards[to]
  const card = source.find((deal) => deal.id === active.id)!
  const index = indexInNewColumn(target, active, over)
  return {
    ...cards,
    [from]: source.filter((deal) => deal.id !== active.id),
    [to]: [...target.slice(0, index), card, ...target.slice(index)],
  }
}

/** Over a card, the card goes below it when it's past the card's middle; over the column, at the end. */
function indexInNewColumn(target: Deal[], active: Active, over: Over): number {
  if (isStage(over.id)) return target.length
  const overIndex = target.findIndex((deal) => deal.id === over.id)
  if (overIndex < 0) return target.length
  const translated = active.rect.current.translated
  const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2
  return overIndex + (below ? 1 : 0)
}

/** The card's index in its column once it's dropped over another card there. */
function indexAfterDrop(column: Deal[], activeId: UniqueIdentifier, overId: UniqueIdentifier): number {
  const from = column.findIndex((deal) => deal.id === activeId)
  const to = column.findIndex((deal) => deal.id === overId)
  const ordered = to >= 0 && from !== to ? arrayMove(column, from, to) : column
  return ordered.findIndex((deal) => deal.id === activeId)
}

/** The card's place in a column, counting from 1, and how many cards the column will hold with it. */
function positionInColumn(column: Deal[], activeId: UniqueIdentifier, overId: UniqueIdentifier) {
  const overIndex = column.findIndex((deal) => deal.id === overId)
  const activeIndex = column.findIndex((deal) => deal.id === activeId)
  const position = overIndex >= 0 ? overIndex + 1 : activeIndex >= 0 ? activeIndex + 1 : column.length + 1
  const total = column.length + (activeIndex >= 0 ? 0 : 1)
  return { position, total }
}

/**
 * Keyboard moves: up and down move within a column, as dnd-kit's sortable lists do. Left and right
 * move to the top of the next column, which the built-in version, made for a single list, doesn't.
 */
function columnKeyboardCoordinates(cards: Cards | null): KeyboardCoordinateGetter {
  return (event, args) => {
    if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return sortableKeyboardCoordinates(event, args)
    event.preventDefault()
    const { active, over, droppableRects } = args.context
    if (!active || !cards) return undefined
    const current = stageOf(cards, over?.id ?? active.id)
    if (!current) return undefined
    const next = STAGE_ORDER[STAGE_ORDER.indexOf(current) + (event.code === 'ArrowRight' ? 1 : -1)]
    const rect = next ? droppableRects.get(next) : undefined
    return rect ? { x: rect.left + 3, y: rect.top + 2 } : undefined
  }
}

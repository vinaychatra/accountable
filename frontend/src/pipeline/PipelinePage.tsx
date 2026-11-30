import { DndContext, DragOverlay } from '@dnd-kit/core'
import { useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { DealForm } from '@/deals/DealForm'
import { money, todayIso } from '@/lib/format'
import { STAGE_ORDER, type StageKey, stageRule, useMeta } from '@/lib/stages'
import { usePipeline, useMoveDeal } from './api'
import { moveCard, neighbours, placeOf } from './board'
import { Column } from './Column'
import { ClosedRow } from './ClosedRow'
import { DealCard } from './DealCard'
import { type Drop, useCardDrag } from './useCardDrag'

export function PipelinePage() {
  const { data: board } = usePipeline()
  const { data: meta } = useMeta()
  const move = useMoveDeal()
  const [adding, setAdding] = useState<StageKey | null>(null)

  const saveDrop = ({ dealId, stage, index }: Drop) => {
    if (!board || !meta) return
    const before = placeOf(board, dealId)
    // Gone if it was deleted elsewhere while it was held, so there's nothing left to move.
    if (!before || (before.stage === stage && before.index === index)) return
    const next = moveCard(board, dealId, stage, index, meta.stages, todayIso())
    move.mutate({ dealId, ...neighbours(next, dealId), next })
  }

  const { cards, lifted, dndContextProps } = useCardDrag(board, saveDrop)

  if (!board || !meta || !cards) return <PipelineSkeleton />

  return (
    <div className="flex h-[calc(100vh-132px)] min-h-[560px] flex-col">
      <PageHeader title="Pipeline" subtitle="Drag a card to change its stage or its place">
        <div className="mr-2 flex items-end gap-9">
          <Figure label="Open pipeline" value={money(board.board.value)} currency testId="board-value" />
          <Figure label="Expected revenue" value={money(board.board.expected)} currency testId="board-expected" />
          <Figure label="Open deals" value={String(board.board.count)} testId="board-count" />
        </div>
      </PageHeader>
      <DndContext {...dndContextProps}>
        <div
          className="grid min-h-0 flex-1 grid-cols-[repeat(4,minmax(0,1.3fr))_repeat(2,minmax(0,1fr))] gap-3.5"
          aria-label="Deals by stage"
        >
          {board.columns.map((column) => (
            <Column
              key={column.stage}
              column={column}
              deals={cards[column.stage]}
              onAdd={() => setAdding(column.stage)}
            />
          ))}
        </div>
        {/* The lifted card never takes the pointer. It stays on screen while it animates into place after a drop,
            and would otherwise swallow a click meant for the card under it, so the next drag wouldn't start. */}
        <DragOverlay dropAnimation={{ duration: 160, easing: 'ease-out' }} style={{ pointerEvents: 'none' }}>
          {lifted &&
            (stageRule(meta, lifted.stage).open ? (
              <DealCard deal={lifted.deal} lifted />
            ) : (
              <ClosedRow deal={lifted.deal} lifted />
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

function Figure({
  label,
  value,
  currency = false,
  testId,
}: {
  label: string
  value: string
  currency?: boolean
  testId: string
}) {
  return (
    <div className="grid">
      <span className="text-[12.5px] text-muted">{label}</span>
      <span className="num text-[22px] leading-[1.2] font-semibold tracking-[-0.03em]" data-testid={testId}>
        {value}
        {currency && (
          <small className="ml-1.5 font-sans text-[11.5px] font-medium tracking-normal text-muted">USD</small>
        )}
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

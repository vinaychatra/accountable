// The board's rules in the browser, so a card's move and the totals show the moment it lands.
// The backend works out the same figures with the same formula, and its answer replaces these.
import type { Deal } from '@/deals/api'
import type { StageKey, StageRule } from '@/lib/stages'

export type Totals = { count: number; value: number; expected: number }
export type BoardColumn = Totals & { stage: StageKey; label: string; open: boolean; deals: Deal[] }
export type Board = { columns: BoardColumn[]; board: Totals }

/** A deal's expected revenue, exactly, in cents: dollars times percent. */
export const expectedCents = (value: number, probability: number) => value * probability

/** Cents to whole dollars, half up. Totals add the cents first and round once. */
export const toDollars = (cents: number) => Math.floor((cents + 50) / 100)

export function totals(deals: Deal[]): Totals {
  const cents = deals.reduce((sum, deal) => sum + expectedCents(deal.value, deal.probability), 0)
  return { count: deals.length, value: deals.reduce((sum, deal) => sum + deal.value, 0), expected: toDollars(cents) }
}

function withTotals(columns: BoardColumn[]): Board {
  const recounted = columns.map((column) => ({ ...column, ...totals(column.deals) }))
  return {
    columns: recounted,
    board: totals(recounted.filter((column) => column.open).flatMap((column) => column.deals)),
  }
}

/**
 * Moves a card to a stage, at an index in that column's final order. A new stage brings the
 * stage's usual probability, today as the close date for Won and Lost, and a new late flag.
 */
export function moveCard(
  board: Board,
  dealId: number,
  toStage: StageKey,
  toIndex: number,
  rules: StageRule[],
  today: string,
): Board {
  const deal = board.columns.flatMap((column) => column.deals).find((d) => d.id === dealId)
  if (!deal) return board
  let moved = deal
  if (deal.stage !== toStage) {
    const rule = rules.find((r) => r.key === toStage)!
    const closeDate = rule.open ? deal.close_date : today
    moved = {
      ...deal,
      stage: toStage,
      probability: rule.probability,
      close_date: closeDate,
      expected: toDollars(expectedCents(deal.value, rule.probability)),
      is_late: rule.open && closeDate !== null && closeDate < today,
    }
  }
  const columns = board.columns.map((column) => {
    const rest = column.deals.filter((d) => d.id !== dealId)
    if (column.stage !== toStage) return { ...column, deals: rest }
    const index = Math.max(0, Math.min(toIndex, rest.length))
    return { ...column, deals: [...rest.slice(0, index), moved, ...rest.slice(index)] }
  })
  return withTotals(columns)
}

/** The column a card is in, and the cards above and below it: what the move endpoint needs. */
export function neighbours(
  board: Board,
  dealId: number,
): { stage: StageKey; before_id: number | null; after_id: number | null } {
  for (const column of board.columns) {
    const index = column.deals.findIndex((d) => d.id === dealId)
    if (index >= 0) {
      return {
        stage: column.stage,
        before_id: column.deals[index - 1]?.id ?? null,
        after_id: column.deals[index + 1]?.id ?? null,
      }
    }
  }
  throw new Error(`Deal ${dealId} isn't on the board`)
}

/** Where a card is: its column and its index in it. */
export function placeOf(board: Board, dealId: number): { stage: StageKey; index: number } | null {
  for (const column of board.columns) {
    const index = column.deals.findIndex((d) => d.id === dealId)
    if (index >= 0) return { stage: column.stage, index }
  }
  return null
}

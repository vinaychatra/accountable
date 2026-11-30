import { describe, expect, it } from 'vitest'
import type { Deal } from '@/deals/api'
import type { StageKey, StageRule } from '@/lib/stages'
import { type Board, expectedCents, moveCard, neighbours, placeOf, toDollars, totals } from './board'

const RULES: StageRule[] = [
  { key: 'new', label: 'New', probability: 10, open: true },
  { key: 'qualified', label: 'Qualified', probability: 25, open: true },
  { key: 'proposal', label: 'Proposal', probability: 50, open: true },
  { key: 'negotiation', label: 'Negotiation', probability: 75, open: true },
  { key: 'won', label: 'Won', probability: 100, open: false },
  { key: 'lost', label: 'Lost', probability: 0, open: false },
]
const TODAY = '2026-11-29'

function deal(id: number, stage: StageKey, value: number, close_date: string | null = null): Deal {
  const probability = RULES.find((r) => r.key === stage)!.probability
  return {
    id,
    name: `Deal ${id}`,
    stage,
    value,
    probability,
    expected: toDollars(expectedCents(value, probability)),
    close_date,
    is_late: false,
    position: id,
    organization: null,
    contact: null,
  }
}

function board(deals: Deal[]): Board {
  const columns = RULES.map((rule) => {
    const inColumn = deals.filter((d) => d.stage === rule.key)
    return { stage: rule.key, label: rule.label, open: rule.open, deals: inColumn, ...totals(inColumn) }
  })
  return { columns, board: totals(columns.filter((c) => c.open).flatMap((c) => c.deals)) }
}

const column = (b: Board, stage: StageKey) => b.columns.find((c) => c.stage === stage)!
const ids = (b: Board, stage: StageKey) => column(b, stage).deals.map((d) => d.id)

describe('rounding, the same cases as backend/tests/test_deals.py', () => {
  it.each([
    [12345, 10, 1235],
    [12345, 50, 6173],
    [1, 50, 1],
    [999, 75, 749],
    [8000, 25, 2000],
    [0, 75, 0],
  ])('$%i at %i%% is $%i', (value, probability, dollars) => {
    expect(toDollars(expectedCents(value, probability))).toBe(dollars)
  })

  it('rounds a total once', () => {
    expect(totals([deal(1, 'proposal', 1), deal(2, 'proposal', 1), deal(3, 'proposal', 1)]).expected).toBe(2)
  })
})

describe('moveCard', () => {
  const start = board([
    deal(1, 'proposal', 10000, '2026-12-20'),
    deal(2, 'proposal', 20000),
    deal(3, 'negotiation', 40000, '2026-11-01'),
  ])

  it('moves a card to another column with its new stage, probability and totals', () => {
    const next = moveCard(start, 1, 'negotiation', 1, RULES, TODAY)
    expect(ids(next, 'proposal')).toEqual([2])
    expect(ids(next, 'negotiation')).toEqual([3, 1])
    const moved = column(next, 'negotiation').deals[1]
    expect([moved.stage, moved.probability, moved.expected, moved.close_date]).toEqual([
      'negotiation',
      75,
      7500,
      '2026-12-20',
    ])
    expect(column(next, 'proposal')).toMatchObject({ count: 1, value: 20000, expected: 10000 })
    expect(column(next, 'negotiation')).toMatchObject({ count: 2, value: 50000, expected: 37500 })
    expect(next.board).toEqual({ count: 3, value: 70000, expected: 47500 })
  })

  it('sets today as the close date for Won and Lost, and takes won deals off the open totals', () => {
    const next = moveCard(start, 3, 'won', 0, RULES, TODAY)
    expect(column(next, 'won').deals[0]).toMatchObject({ probability: 100, close_date: TODAY, is_late: false })
    expect(next.board).toEqual({ count: 2, value: 30000, expected: 15000 })
  })

  it('flags a deal moved back to an open stage with a past close date as late', () => {
    const won = moveCard(start, 3, 'won', 0, RULES, '2026-11-20')
    const reopened = moveCard(won, 3, 'proposal', 0, RULES, TODAY)
    expect(column(reopened, 'proposal').deals[0]).toMatchObject({
      is_late: true,
      close_date: '2026-11-20',
      probability: 50,
    })
  })

  it('reorders within a column without changing the deal', () => {
    const next = moveCard(start, 1, 'proposal', 1, RULES, TODAY)
    expect(ids(next, 'proposal')).toEqual([2, 1])
    expect(column(next, 'proposal').deals[1].probability).toBe(50)
  })

  it('moves a card into an empty column', () => {
    const next = moveCard(start, 2, 'new', 0, RULES, TODAY)
    expect(ids(next, 'new')).toEqual([2])
    expect(column(next, 'new').expected).toBe(2000)
  })
})

describe('neighbours', () => {
  const b = board([deal(1, 'new', 1), deal(2, 'new', 1), deal(3, 'new', 1), deal(4, 'won', 1)])
  it('sends the cards above and below for a drop at the top, middle and bottom', () => {
    expect(neighbours(b, 1)).toEqual({ stage: 'new', before_id: null, after_id: 2 })
    expect(neighbours(b, 2)).toEqual({ stage: 'new', before_id: 1, after_id: 3 })
    expect(neighbours(b, 3)).toEqual({ stage: 'new', before_id: 2, after_id: null })
    expect(neighbours(b, 4)).toEqual({ stage: 'won', before_id: null, after_id: null })
  })
})

describe('a deal that isn’t on the board', () => {
  const b = board([deal(1, 'new', 1)])
  it('leaves the board as it is when it’s moved', () => {
    expect(moveCard(b, 99, 'won', 0, RULES, TODAY)).toBe(b)
  })

  it('has no place and no neighbours', () => {
    expect(placeOf(b, 1)).toEqual({ stage: 'new', index: 0 })
    expect(placeOf(b, 99)).toBeNull()
    expect(() => neighbours(b, 99)).toThrow("Deal 99 isn't on the board")
  })
})

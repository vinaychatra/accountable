import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useParams } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import type { Deal } from '@/deals/api'
import { queryClient } from '@/lib/api'
import type { StageKey, StageRule } from '@/lib/stages'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import { type Board, expectedCents, moveCard, toDollars, totals } from './board'
import { PipelinePage } from './PipelinePage'

const RULES: StageRule[] = [
  { key: 'new', label: 'New', probability: 10, open: true },
  { key: 'qualified', label: 'Qualified', probability: 25, open: true },
  { key: 'proposal', label: 'Proposal', probability: 50, open: true },
  { key: 'negotiation', label: 'Negotiation', probability: 75, open: true },
  { key: 'won', label: 'Won', probability: 100, open: false },
  { key: 'lost', label: 'Lost', probability: 0, open: false },
]
const META = { stages: RULES, statuses: [], activity_types: [] }
const TODAY = '2026-11-29'

function deal(id: number, name: string, stage: StageKey, value: number, extra: Partial<Deal> = {}): Deal {
  const probability = RULES.find((r) => r.key === stage)!.probability
  return {
    id,
    name,
    stage,
    value,
    probability,
    expected: toDollars(expectedCents(value, probability)),
    close_date: null,
    is_late: false,
    position: id,
    organization: null,
    contact: null,
    ...extra,
  }
}

function boardOf(deals: Deal[]): Board {
  const columns = RULES.map((rule) => {
    const inColumn = deals.filter((d) => d.stage === rule.key)
    return { stage: rule.key, label: rule.label, open: rule.open, deals: inColumn, ...totals(inColumn) }
  })
  return { columns, board: totals(columns.filter((c) => c.open).flatMap((c) => c.deals)) }
}

const BOARD = boardOf([
  deal(1, 'Fleet tracking', 'new', 10000, {
    close_date: '2026-12-20',
    organization: { id: 3, name: 'Harbour Freight' },
    contact: { id: 5, name: 'Jo Baker' },
  }),
  deal(2, 'Website rebuild', 'qualified', 20000, { close_date: '2026-11-01', is_late: true }),
  deal(3, 'Data migration', 'proposal', 40000),
  deal(6, 'Cloud backup', 'proposal', 12000),
  deal(4, 'Annual licence', 'won', 8000, { close_date: '2026-11-17', organization: { id: 7, name: 'Northwind' } }),
  deal(5, 'Support plan', 'lost', 5000, { close_date: '2026-09-30' }),
])

/**
 * jsdom has no layout, so dnd-kit can't tell where anything is. This lays the board out as it looks:
 * columns side by side, 220 px apart, and each column's cards stacked 120 px apart from the top.
 * The lifted card fills the box dnd-kit places it in with inline styles, as it would in a browser.
 */
function fakeLayout(this: Element): DOMRect {
  const overlay = this.closest<HTMLElement>('[style*="position: fixed"]')
  if (overlay) {
    const { left, top, width, height } = overlay.style
    return rect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height))
  }
  const column = this.closest('section[aria-label]')
  if (!column?.parentElement) return rect(0, 0, 0, 0)
  const left = [...column.parentElement.children].indexOf(column) * 220
  const card = this.closest('article')
  if (!card?.parentElement) return rect(left, 0, 200, 1000)
  return rect(left, 100 + [...card.parentElement.children].indexOf(card) * 120, 200, 100)
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
  const r = { left, top, width, height, x: left, y: top, right: left + width, bottom: top + height }
  return { ...r, toJSON: () => r }
}

let calls: { method: string; path: string; body: unknown }[]

function backend(routes: Record<string, unknown> = {}) {
  const fake = fakeFetch({ '/pipeline': BOARD, '/meta': META, '/organizations': [], '/contacts': [], ...routes })
  calls = fake.calls
  vi.stubGlobal('fetch', fake.fetchMock)
}

function DealOpened() {
  return <p>Page of deal {useParams().id}</p>
}

function renderBoard() {
  // Moves update the app's own query client, so the page is rendered with it.
  renderWithApp(
    <>
      <Routes>
        <Route path="/" element={<PipelinePage />} />
        <Route path="/deals/:id" element={<DealOpened />} />
      </Routes>
      <Toaster />
    </>,
    queryClient,
  )
}

const column = (name: string) => screen.getByRole('region', { name })
const cardNames = (name: string) =>
  within(column(name))
    .queryAllByRole('button', { name: /^(?!Add deal)/ })
    .map((card) => card.getAttribute('aria-label'))
const card = (name: string) => screen.getByRole('button', { name })

type User = ReturnType<typeof userEvent.setup>

/** Lifts the focused card. dnd-kit starts listening for the next keys a moment after the lift. */
async function lift(user: User, name: string) {
  card(name).focus()
  await user.keyboard('[Space]')
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

/** Lifts a card with the keyboard, presses the given keys, and drops it. */
async function moveWithKeyboard(user: User, name: string, keys: string) {
  await lift(user, name)
  if (keys) await user.keyboard(keys)
  await user.keyboard('[Space]')
}

const moveRequest = () => calls.find((c) => c.method === 'POST')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 10, 0))
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(fakeLayout)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  queryClient.clear()
})

describe('PipelinePage', () => {
  it('shows a loading board until the deals arrive', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    renderBoard()
    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true')
  })

  it('sums up the open deals', async () => {
    backend()
    renderBoard()
    expect(await screen.findByTestId('board-value')).toHaveTextContent('$82,000USD')
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$32,000USD')
    expect(screen.getByTestId('board-count')).toHaveTextContent('4')
    expect(document.title).toBe('Pipeline · Accountable')
  })

  it('shows six columns, New to Lost, each with its count and totals', async () => {
    backend()
    renderBoard()
    const board = await screen.findByLabelText('Deals by stage')
    expect(
      within(board)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
    const proposal = within(column('Proposal'))
    expect(proposal.getByLabelText('2 deals')).toBeInTheDocument()
    expect(proposal.getByText('$52,000')).toBeInTheDocument()
    expect(proposal.getByText('Expected')).toHaveTextContent('Expected $26,000')
    expect(within(column('Negotiation')).getByLabelText('0 deals')).toBeInTheDocument()
  })

  it('shows each open deal as a card, and each closed one as a row', async () => {
    backend()
    renderBoard()
    const fleet = await screen.findByRole('button', { name: 'Fleet tracking' })
    for (const text of ['$10,000', 'JB', 'Harbour Freight', '10%', 'Dec 20, 2026']) {
      expect(within(fleet).getByText(text)).toBeInTheDocument()
    }
    expect(within(fleet).queryByText('Late')).not.toBeInTheDocument()
    expect(within(card('Website rebuild')).getByText('Late')).toBeInTheDocument()
    expect(card('Annual licence')).toHaveTextContent('Annual licenceNorthwindWon Nov 17$8,000')
    expect(card('Support plan')).toHaveTextContent('Support planLost Sep 30$5,000')
  })

  it('opens a deal when its card is clicked, or when Enter is pressed on it', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await user.click(await screen.findByText('Harbour Freight'))
    expect(screen.getByText('Page of deal 1')).toBeInTheDocument()
  })

  it('opens a deal with Enter', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    ;(await screen.findByRole('button', { name: 'Data migration' })).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Page of deal 3')).toBeInTheDocument()
  })

  it('opens the new deal form with the column’s stage chosen', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await user.click(await screen.findByRole('button', { name: 'Add deal in Proposal' }))
    expect(await screen.findByRole('heading', { name: 'New deal' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('proposal')
    expect(screen.getByRole('spinbutton', { name: 'Probability of close' })).toHaveValue(50)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'New deal' })).not.toBeInTheDocument())
  })

  it('moves a card to the top of the next column with the keyboard, and updates the totals at once', async () => {
    const saved = moveCard(BOARD, 1, 'qualified', 0, RULES, TODAY)
    let answer: (response: Response) => void = () => {}
    backend({ 'POST /deals/1/move': () => new Promise<Response>((resolve) => (answer = resolve)) })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await lift(user, 'Fleet tracking')
    await user.keyboard('[ArrowRight]')
    expect(await screen.findByText(/Moved into Qualified, position 1 of 2\./)).toBeInTheDocument()
    await user.keyboard('[Space]')

    await waitFor(() =>
      expect(moveRequest()).toEqual({
        method: 'POST',
        path: '/deals/1/move',
        body: { stage: 'qualified', before_id: null, after_id: 2 },
      }),
    )
    expect(cardNames('Qualified')).toEqual(['Fleet tracking', 'Website rebuild'])
    expect(cardNames('New')).toEqual([])
    expect(within(card('Fleet tracking')).getByText('25%')).toBeInTheDocument()
    // $10,000 at 25% instead of 10%: $1,500 more expected.
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$33,500USD')
    expect(screen.getByText('Dropped Fleet tracking in Qualified.')).toBeInTheDocument()

    await act(async () => answer(jsonResponse(saved)))
    expect(cardNames('Qualified')).toEqual(['Fleet tracking', 'Website rebuild'])
  })

  it('moves a card down its own column with the keyboard', async () => {
    backend({ 'POST /deals/3/move': (body: unknown) => jsonResponse({ ...BOARD, body }) })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Data migration' })
    await lift(user, 'Data migration')
    await user.keyboard('[ArrowDown]')
    expect(await screen.findByText('Moved into Proposal, position 2 of 2.')).toBeInTheDocument()
    await user.keyboard('[Space]')
    await waitFor(() => expect(moveRequest()?.body).toEqual({ stage: 'proposal', before_id: 6, after_id: null }))
  })

  it('closes a deal by moving it to Won', async () => {
    let answer: (response: Response) => void = () => {}
    backend({ 'POST /deals/3/move': () => new Promise<Response>((resolve) => (answer = resolve)) })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Data migration' })
    await moveWithKeyboard(user, 'Data migration', '[ArrowRight][ArrowRight]')
    await waitFor(() => expect(moveRequest()?.body).toEqual({ stage: 'won', before_id: null, after_id: 4 }))
    expect(card('Data migration')).toHaveTextContent('Won Nov 29$40,000')
    expect(screen.getByTestId('board-count')).toHaveTextContent('3')
    await act(async () => answer(jsonResponse(BOARD)))
  })

  it('leaves the card where it was when the move is cancelled, or dropped where it started', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await lift(user, 'Fleet tracking')
    await user.keyboard('[ArrowRight]')
    await user.keyboard('[Escape]')
    expect(await screen.findByText('Cancelled. Fleet tracking went back where it was.')).toBeInTheDocument()
    expect(cardNames('New')).toEqual(['Fleet tracking'])

    await moveWithKeyboard(user, 'Fleet tracking', '')
    expect(cardNames('New')).toEqual(['Fleet tracking'])
    expect(moveRequest()).toBeUndefined()
  })

  it('puts the card back, and says so, when the move can’t be saved', async () => {
    backend({ 'POST /deals/1/move': () => jsonResponse({ detail: 'Something went wrong.' }, 400) })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await moveWithKeyboard(user, 'Fleet tracking', '[ArrowRight]')
    expect(await screen.findByText("Couldn't move the deal. Try again.")).toBeInTheDocument()
    expect(cardNames('New')).toEqual(['Fleet tracking'])
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$32,000USD')
  })

  it('moves a card to the column on its left with the keyboard', async () => {
    backend({ 'POST /deals/2/move': () => jsonResponse(BOARD) })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Website rebuild' })
    await moveWithKeyboard(user, 'Website rebuild', '[ArrowLeft]')
    await waitFor(() => expect(moveRequest()?.body).toEqual({ stage: 'new', before_id: null, after_id: 1 }))
  })

  it('keeps a card in Lost when it’s moved right, past the last column', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Support plan' })
    await moveWithKeyboard(user, 'Support plan', '[ArrowRight]')
    expect(screen.getByText('Dropped Support plan in Lost.')).toBeInTheDocument()
    expect(cardNames('Lost')).toEqual(['Support plan'])
    expect(moveRequest()).toBeUndefined()
  })

  it('shows the backend’s message and reloads the board when the deal changed elsewhere', async () => {
    backend({
      'POST /deals/1/move': () =>
        jsonResponse({ detail: 'This deal was changed elsewhere. The board has been reloaded.' }, 409),
    })
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await moveWithKeyboard(user, 'Fleet tracking', '[ArrowRight]')
    expect(await screen.findByText('This deal was changed elsewhere. The board has been reloaded.')).toBeInTheDocument()
    await waitFor(() => expect(calls.filter((c) => c.path === '/pipeline')).toHaveLength(2))
  })

  it('drops a card dragged with the pointer below the card it was brought over', async () => {
    backend({ 'POST /deals/3/move': () => jsonResponse(BOARD) })
    renderBoard()
    const migration = await screen.findByRole('button', { name: 'Data migration' })
    // Picked up near its top edge and brought over the lower half of the card at the top of Qualified,
    // then let go over the slot that opened below it.
    fireEvent.pointerDown(migration, { clientX: 540, clientY: 110, button: 0, isPrimary: true })
    fireEvent.pointerMove(document, { clientX: 500, clientY: 120 })
    fireEvent.pointerMove(document, { clientX: 320, clientY: 190 })
    await waitFor(() => expect(cardNames('Qualified')).toEqual(['Website rebuild', 'Data migration']))
    fireEvent.pointerMove(document, { clientX: 320, clientY: 260 })
    fireEvent.pointerUp(document, { clientX: 320, clientY: 260 })
    await waitFor(() => expect(moveRequest()?.body).toEqual({ stage: 'qualified', before_id: 2, after_id: null }))
  })

  it('lets go of a card that was deleted elsewhere while it was lifted', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await lift(user, 'Fleet tracking')
    const withoutIt = boardOf(BOARD.columns.flatMap((c) => c.deals).filter((d) => d.id !== 1))
    act(() => queryClient.setQueryData(['pipeline'], withoutIt))
    await user.keyboard('[Escape]')
    expect(await screen.findByText('Cancelled. the deal went back where it was.')).toBeInTheDocument()
    expect(cardNames('New')).toEqual([])
  })

  it('drops a card that was deleted elsewhere while it was lifted without trying to move it', async () => {
    backend()
    const user = userEvent.setup()
    renderBoard()
    await screen.findByRole('button', { name: 'Fleet tracking' })
    await lift(user, 'Fleet tracking')
    const withoutIt = boardOf(BOARD.columns.flatMap((c) => c.deals).filter((d) => d.id !== 1))
    act(() => queryClient.setQueryData(['pipeline'], withoutIt))
    await user.keyboard('[ArrowRight][Space]')
    await waitFor(() => expect(cardNames('New')).toEqual([]))
    expect(moveRequest()).toBeUndefined()
  })

  it('drops a card dragged with the pointer into an empty column', async () => {
    backend({ 'POST /deals/3/move': () => jsonResponse(BOARD) })
    renderBoard()
    const migration = await screen.findByRole('button', { name: 'Data migration' })
    fireEvent.pointerDown(migration, { clientX: 540, clientY: 150, button: 0, isPrimary: true })
    fireEvent.pointerMove(document, { clientX: 560, clientY: 150 })
    fireEvent.pointerMove(document, { clientX: 760, clientY: 600 })
    expect(await screen.findByText('Moved into Negotiation, position 1 of 1.')).toBeInTheDocument()
    fireEvent.pointerUp(document, { clientX: 760, clientY: 600 })
    await waitFor(() => expect(moveRequest()?.body).toEqual({ stage: 'negotiation', before_id: null, after_id: null }))
    expect(screen.getByText('Dropped Data migration in Negotiation.')).toBeInTheDocument()
  })
})

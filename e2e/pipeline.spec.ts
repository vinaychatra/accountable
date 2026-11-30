import type { Locator, Page } from '@playwright/test'
import { dealCards, drag, isoDate, panel, row, save } from './helpers'
import { expect, test } from './fixtures'
import { SAMPLE } from './sample'

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const card = (page: Page, stage: string, name: string) => column(page, stage).getByRole('button', { name, exact: true })
/** The deals' names in a column, top to bottom. Each card is named after its deal. */
const order = (page: Page, stage: string) =>
  dealCards(column(page, stage)).getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')))

/** Where a locator sits on screen: its centre point, and its top and bottom edges. */
async function measure(locator: Locator) {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, top: box.y, bottom: box.y + box.height }
}

/** A point between two cards in a column, or above the first, or below the last. */
async function slot(page: Page, stage: string, place: 'top' | 'bottom' | { between: [string, string] }) {
  const firstCard = await measure(dealCards(column(page, stage)).first())
  const x = firstCard.x
  if (place === 'top') return { x, y: firstCard.top + 8 }
  if (place === 'bottom') return { x, y: (await measure(dealCards(column(page, stage)).last())).bottom + 40 }
  const above = await measure(card(page, stage, place.between[0]))
  const below = await measure(card(page, stage, place.between[1]))
  return { x, y: (above.bottom + below.top) / 2 }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.getByTestId('board-value')).toContainText(SAMPLE.openPipeline)
})

test('the board shows the sample totals and the late cards', async ({ page }) => {
  await expect(page.getByTestId('board-expected')).toContainText(SAMPLE.expected)
  await expect(page.getByTestId('board-count')).toHaveText(String(SAMPLE.openDeals))
  for (const [stage, totals] of Object.entries(SAMPLE.columns)) {
    await expect(page.getByTestId(`totals-${stage.toLowerCase()}`)).toContainText(totals.value)
    await expect(dealCards(column(page, stage))).toHaveCount(totals.count)
  }
  const late = dealCards(page).filter({ hasText: 'Late' })
  await expect(late).toHaveCount(3)
  for (const name of SAMPLE.lateDeals) await expect(page.getByRole('button', { name, exact: true })).toContainText('Late')
})

test('dragging a card to another column changes its stage and probability', async ({ page }) => {
  await drag(page, card(page, 'Qualified', 'Patient portal upgrade'), await slot(page, 'Proposal', { between: ['Plant floor dashboards', 'Data migration'] }))
  await expect(card(page, 'Proposal', 'Patient portal upgrade')).toContainText('50%')
  expect(await order(page, 'Proposal')).toEqual(['Plant floor dashboards', 'Patient portal upgrade', 'Data migration', 'Point-of-sale refresh'])
  await page.reload()
  expect(await order(page, 'Proposal')).toEqual(['Plant floor dashboards', 'Patient portal upgrade', 'Data migration', 'Point-of-sale refresh'])

  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await expect(row(page, 'Patient portal upgrade')).toContainText('Proposal')
  await expect(row(page, 'Patient portal upgrade')).toContainText('50%')
})

test('a card dropped at the top, at the bottom or in an empty column stays there', async ({ page }) => {
  await drag(page, card(page, 'New', 'Support plan renewal'), await slot(page, 'Qualified', 'top'))
  await expect(card(page, 'Qualified', 'Support plan renewal')).toBeVisible()
  await drag(page, card(page, 'New', 'Loyalty app pilot'), await slot(page, 'Qualified', 'bottom'))
  await expect(dealCards(column(page, 'New'))).toHaveCount(0)
  await page.reload()
  expect(await order(page, 'Qualified')).toEqual(['Support plan renewal', 'Patient portal upgrade', 'Fleet tracking rollout', 'Loyalty app pilot'])

  // New is empty now: drop a card anywhere in it.
  const empty = await measure(column(page, 'New'))
  await drag(page, card(page, 'Qualified', 'Fleet tracking rollout'), { x: empty.x, y: empty.y })
  await expect(card(page, 'New', 'Fleet tracking rollout')).toContainText('10%')
  await page.reload()
  expect(await order(page, 'New')).toEqual(['Fleet tracking rollout'])
})

test('a card moved higher or lower in its own column stays there', async ({ page }) => {
  await drag(page, card(page, 'Proposal', 'Point-of-sale refresh'), await slot(page, 'Proposal', 'top'))
  await expect.poll(() => order(page, 'Proposal')).toEqual(['Point-of-sale refresh', 'Plant floor dashboards', 'Data migration'])
  await page.reload()
  expect(await order(page, 'Proposal')).toEqual(['Point-of-sale refresh', 'Plant floor dashboards', 'Data migration'])

  await drag(page, card(page, 'Proposal', 'Point-of-sale refresh'), await slot(page, 'Proposal', 'bottom'))
  await expect.poll(() => order(page, 'Proposal')).toEqual(['Plant floor dashboards', 'Data migration', 'Point-of-sale refresh'])
  await page.reload()
  expect(await order(page, 'Proposal')).toEqual(['Plant floor dashboards', 'Data migration', 'Point-of-sale refresh'])
})

test('the totals change before the move is saved', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  await drag(page, card(page, 'Negotiation', 'Clinic scheduling suite'), await slot(page, 'Won', 'top'))
  // Clinic scheduling suite is $96,000, so the open pipeline drops to $256,000 at once.
  await expect(page.getByTestId('board-value')).toContainText('$256,000')
  await expect(page.getByTestId('board-count')).toHaveText('8')
  await expect(page.getByTestId('totals-negotiation')).toContainText('$31,000')
  release()
  await expect(page.getByTestId('totals-won')).toContainText('$427,000')
})

test('a move that fails to save goes back, with a message', async ({ page, guard }) => {
  guard.allowConsole(/status of 500/)
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail": "Something went wrong."}' }),
  )
  await drag(page, card(page, 'Qualified', 'Fleet tracking rollout'), await slot(page, 'Proposal', 'top'))
  await expect(page.getByText("Couldn't move the deal. Try again.")).toBeVisible()
  await expect(card(page, 'Qualified', 'Fleet tracking rollout')).toBeVisible()
  await expect(page.getByTestId('board-value')).toContainText(SAMPLE.openPipeline)
})

test('dragging to Won sets the close date to today and adds the stage change', async ({ page }) => {
  await drag(page, card(page, 'Negotiation', 'Clinic scheduling suite'), await slot(page, 'Won', 'top'))
  await expect(card(page, 'Won', 'Clinic scheduling suite')).toBeVisible()
  const deals = await (await page.request.get('/api/deals')).json()
  const clinic = deals.find((d: { name: string }) => d.name === 'Clinic scheduling suite')
  expect(clinic.close_date).toBe(isoDate())
  expect(clinic.probability).toBe(100)
  const detail = await (await page.request.get(`/api/deals/${clinic.id}`)).json()
  expect(detail.timeline[0].description).toBe('Moved from Negotiation to Won')
})

test('"+" on a column adds a deal at the top of it', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
  await expect(panel(page).getByLabel('Stage')).toHaveValue('proposal')
  await expect(panel(page).getByLabel('Probability of close')).toHaveValue('50')
  await panel(page).getByLabel('Name').fill('Warehouse robots')
  await panel(page).getByLabel('Value').fill('55000')
  await save(page, 'Deal saved')
  await expect.poll(() => order(page, 'Proposal')).toEqual(['Warehouse robots', 'Plant floor dashboards', 'Data migration', 'Point-of-sale refresh'])
  await expect(page.getByTestId('board-value')).toContainText('$407,000')
})

test('a card moves with the keyboard', async ({ page }) => {
  await card(page, 'New', 'Support plan renewal').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  // Wait for the screen reader's words, as a person would before dropping.
  await expect(page.getByRole('status').filter({ hasText: 'Moved into New, position 2 of 2.' })).toBeAttached()
  await page.keyboard.press('Space')
  await expect.poll(() => order(page, 'New')).toEqual(['Loyalty app pilot', 'Support plan renewal'])
  await page.reload()
  expect(await order(page, 'New')).toEqual(['Loyalty app pilot', 'Support plan renewal'])

  await card(page, 'New', 'Support plan renewal').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('status').filter({ hasText: 'Moved into Qualified' })).toBeAttached()
  await page.keyboard.press('Space')
  await expect(card(page, 'Qualified', 'Support plan renewal')).toContainText('25%')
})

test('clicking a card opens the deal', async ({ page }) => {
  await card(page, 'Proposal', 'Data migration').click()
  await expect(page).toHaveURL(/\/deals\/\d+$/)
})

import type { Page } from '@playwright/test'
import { confirmDelete, panel, save } from './helpers'
import { expect, test } from './fixtures'

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).getByRole('listitem')
const logBox = (page: Page) => page.getByRole('form', { name: 'Log activity' })

async function open(page: Page, table: 'contacts' | 'deals', name: string) {
  await page.goto(`/${table}`)
  await page.getByRole('link', { name, exact: true }).first().click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

function inDays(days: number) {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

test('log a note on a contact, and edit and delete it', async ({ page }) => {
  await open(page, 'contacts', 'Leo Fischer')
  await logBox(page).getByLabel('Description').fill('Sent the brochure')
  await logBox(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page).first()).toContainText('Sent the brochure')
  await expect(entries(page).first()).toContainText('Note,')
  await expect(logBox(page).getByLabel('Description')).toHaveValue('')

  await timeline(page).getByRole('button', { name: 'Edit note: Sent the brochure' }).click()
  await panel(page).getByLabel('Description').fill('Sent the brochure and the price list')
  await save(page, 'Activity saved')
  await expect(entries(page).first()).toContainText('Sent the brochure and the price list')

  await timeline(page).getByRole('button', { name: 'Delete note: Sent the brochure and the price list' }).click()
  await confirmDelete(page, 'Delete this note?', 'This note will be deleted.')
  await expect(timeline(page)).not.toContainText('Sent the brochure')
})

test('a call with a follow-up on a deal shows on its main contact’s timeline too', async ({ page }) => {
  await open(page, 'deals', 'Plant floor dashboards')
  await logBox(page).getByRole('radio', { name: 'Call' }).click()
  await logBox(page).getByLabel('Description').fill('Walked Daniel through pricing')
  await logBox(page).getByLabel('Follow-up').fill(inDays(2))
  await logBox(page).getByRole('button', { name: 'Log activity' }).click()
  const call = entries(page).first()
  await expect(call).toContainText('Walked Daniel through pricing')
  await expect(call).toContainText('Upcoming, in 2 days')

  await page.getByRole('link', { name: 'Daniel Okafor' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Daniel Okafor' })).toBeVisible()
  await expect(entries(page).first()).toContainText('Walked Daniel through pricing')
  await expect(entries(page).first()).toContainText('On deal: Plant floor dashboards')
})

test('a stage change shows on the deal’s and its main contact’s timelines', async ({ page }) => {
  await open(page, 'deals', 'Plant floor dashboards')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await panel(page).getByLabel('Stage').selectOption('Negotiation')
  await save(page, 'Deal saved')
  await expect(entries(page).first()).toHaveAccessibleName('Moved from Proposal to Negotiation')
  await expect(entries(page).first().getByRole('button')).toHaveCount(0)

  await page.getByRole('link', { name: 'Daniel Okafor' }).click()
  await expect(entries(page).first()).toHaveAccessibleName('Moved from Proposal to Negotiation')
  await expect(entries(page).first()).toContainText('On deal: Plant floor dashboards')
})

test('tick a follow-up done in the timeline', async ({ page }) => {
  await open(page, 'deals', 'Data migration')
  const followUp = entries(page).filter({ hasText: 'Send the revised quote' })
  await expect(followUp).toContainText('5 days overdue')
  await followUp.getByRole('checkbox', { name: 'Mark done: Send the revised quote' }).click()
  await expect(followUp).toContainText('Done')
  await page.reload()
  await expect(entries(page).filter({ hasText: 'Send the revised quote' })).toContainText('Done')
})

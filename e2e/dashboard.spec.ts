import type { Page } from '@playwright/test'
import { panel, save } from './helpers'
import { expect, test } from './fixtures'
import { SAMPLE } from './sample'

const followUps = (page: Page) => page.getByRole('region', { name: 'Follow-ups' })

function tomorrow() {
  const day = new Date()
  day.setDate(day.getDate() + 1)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

test('the figures, the funnel and the charts show the sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('revenue-this-month')).toContainText(SAMPLE.wonThisMonth)
  await expect(page.getByTestId('open-pipeline')).toContainText(SAMPLE.openPipeline)
  await expect(page.getByTestId('expected-revenue')).toContainText(SAMPLE.expected)
  await expect(page.getByTestId('deals-won')).toContainText(String(SAMPLE.wonThisMonthCount))
  await expect(page.getByText(`brought in ${SAMPLE.wonLastMonth} from 2 deals.`)).toBeVisible()

  const funnel = page.getByTestId('funnel')
  for (const step of SAMPLE.funnel) {
    await expect(funnel).toContainText(step.value)
    await expect(funnel).toContainText(step.deals)
    if (step.share) await expect(funnel).toContainText(`${step.share} carried on`)
  }

  await expect(followUps(page).getByRole('listitem')).toHaveCount(SAMPLE.overdue + SAMPLE.upcoming)
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)

  // Tooltips: hover the last month of each chart.
  const line = (await page.getByTestId('revenue-chart').boundingBox())!
  await page.mouse.move(line.x + line.width - 82, line.y + line.height / 2)
  await expect(page.getByText(/won from 2 deals/)).toBeVisible()
  const bars = (await page.getByTestId('closed-chart').boundingBox())!
  await page.mouse.move(bars.x + bars.width - 30, bars.y + bars.height / 2)
  await expect(page.getByText('2 deals won, 1 lost')).toBeVisible()
})

test('winning a deal raises this month’s revenue and shows in recent activity', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Clinic scheduling suite' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await panel(page).getByLabel('Stage').selectOption('Won')
  await save(page, 'Deal saved')

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByTestId('revenue-this-month')).toContainText('$159,000')
  await expect(page.getByTestId('deals-won')).toContainText('3')
  await expect(page.getByTestId('open-pipeline')).toContainText('$256,000')
  const latest = page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()
  await expect(latest).toContainText('Moved from')
  await expect(latest).toContainText('Won')
  await expect(latest).toContainText('Clinic scheduling suite')
})

test('a new follow-up shows as upcoming until it is ticked', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Support plan renewal' }).click()
  const log = page.getByRole('form', { name: 'Log activity' })
  await log.getByLabel('Description').fill('Send the contract draft')
  await log.getByLabel('Follow-up').fill(tomorrow())
  await log.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText('Send the contract draft')

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  const item = followUps(page).getByRole('listitem').filter({ hasText: 'Send the contract draft' })
  await expect(item).toContainText('Tomorrow')
  await item.getByRole('checkbox', { name: 'Mark done: Send the contract draft' }).click()
  await expect(item).toHaveCount(0)
  await page.reload()
  await expect(followUps(page)).not.toContainText('Send the contract draft')
})

test('the panel row shrinks when a follow-up is ticked, so the charts never hold it open', async ({ page }) => {
  // The charts fill the row's height, so they must not keep a height the row once had.
  await page.goto('/')
  const funnelPanel = page.getByRole('region', { name: 'Sales funnel' })
  const height = async () => Math.round((await funnelPanel.boundingBox())!.height)
  await expect(page.getByTestId('funnel').locator('svg').first()).toBeVisible()
  await expect(followUps(page).getByRole('listitem')).toHaveCount(SAMPLE.overdue + SAMPLE.upcoming)
  const before = await height()

  await followUps(page).getByRole('checkbox').first().click()
  await expect(followUps(page).getByRole('listitem')).toHaveCount(SAMPLE.overdue + SAMPLE.upcoming - 1)
  await expect.poll(height).toBeLessThan(before - 30)
})

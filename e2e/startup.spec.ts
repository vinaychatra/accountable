import { expect, test } from './fixtures'
import { dealCards, tableRows } from './helpers'
import { SAMPLE } from './sample'

test('the app lands on the dashboard, with sample data on every screen', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Dashboard · Accountable')
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('revenue-this-month')).toContainText(SAMPLE.wonThisMonth)
  await expect(page.getByTestId('open-pipeline')).toContainText(SAMPLE.openPipeline)

  const sections = [
    ['Organizations', 'Brightwave Software', 6],
    ['Contacts', 'Maya Chen', 15],
    ['Deals', 'Clinic scheduling suite', 20],
  ] as const
  for (const [name, example, count] of sections) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveTitle(`${name} · Accountable`)
    await expect(page.getByRole('link', { name: example }).first()).toBeVisible()
    await expect(tableRows(page)).toHaveCount(count)
  }

  await page.getByRole('link', { name: 'Pipeline', exact: true }).click()
  await expect(page).toHaveTitle('Pipeline · Accountable')
  await expect(page.getByTestId('board-value')).toContainText(SAMPLE.openPipeline)
  await expect(dealCards(page)).toHaveCount(20)
})

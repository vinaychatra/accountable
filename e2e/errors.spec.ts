import { expect, test } from './fixtures'
import { tableRows } from './helpers'

test('an unknown address shows a plain page with a way back', async ({ page }) => {
  await page.goto('/nothing-here')
  await expect(page.getByRole('heading', { name: "This page doesn't exist." })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the dashboard' }).click()
  await expect(page).toHaveTitle('Dashboard · Accountable')
})

test('a deleted record’s address says so, with a link to its table', async ({ page, guard }) => {
  guard.allowConsole(/status of 404/)
  await page.goto('/deals/9999')
  await expect(page.getByRole('heading', { name: "This deal doesn't exist. It may have been deleted." })).toBeVisible()
  await page.getByRole('link', { name: 'Go to deals' }).click()
  await expect(page).toHaveTitle('Deals · Accountable')
})

test('the banner shows while the server is unreachable and goes when it is back', async ({ page, guard }) => {
  guard.allowConsole(/ERR_FAILED|Failed to load resource/)
  await page.goto('/organizations')
  await expect(tableRows(page)).toHaveCount(6)

  await page.route('**/api/**', (route) => route.abort())
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  const banner = page.getByRole('alert').filter({ hasText: "Accountable's server isn't responding" })
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('Check the window where you ran npm run dev.')

  await page.unroute('**/api/**')
  // Longer than usual: the banner only checks the server again every few seconds.
  await expect(banner).toBeHidden({ timeout: 10_000 })
  await expect(tableRows(page)).toHaveCount(20)
})

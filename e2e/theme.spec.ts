import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { panel } from './helpers'

// The spec's surfaces, as the browser reports them.
const LIGHT_PAGE = 'rgb(240, 244, 245)' // #F0F4F5
const DARK_PAGE = 'rgb(4, 35, 46)' // #04232E
const BLACK = 'rgb(0, 0, 0)'
const RAISED = 'rgb(10, 50, 64)' // #0A3240
const SEA_MIST = 'rgb(205, 216, 219)' // #CDD8DB

function toggle(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: /^Switch to (dark|light) mode$/ })
}

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('body')).toHaveCSS('background-color', mode === 'dark' ? DARK_PAGE : LIGHT_PAGE)
  await expect(toggle(page)).toHaveAccessibleName(mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
}

async function switchToDark(page: Page) {
  await toggle(page).click()
  await expectMode(page, 'dark')
}

async function openDeal(page: Page, name: string) {
  await page.goto('/deals')
  await page.getByRole('link', { name }).click()
  await expect(page).toHaveTitle(`${name} · Accountable`)
}

test('a fresh visit opens in light mode', async ({ page }) => {
  await page.goto('/')
  await expectMode(page, 'light')
})

test('the toggle is in the top bar on every page', async ({ page }) => {
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/nothing-here']) {
    await page.goto(path)
    await expect(toggle(page), path).toBeVisible()
  }
  await openDeal(page, 'Support plan renewal')
  await expect(toggle(page), 'deal page').toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Maya Chen' }).click()
  await expect(page).toHaveTitle('Maya Chen · Accountable')
  await expect(toggle(page), 'contact page').toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Brightwave Software' }).first().click()
  await expect(page).toHaveTitle('Brightwave Software · Accountable')
  await expect(toggle(page), 'organization page').toBeVisible()
})

test('switching to dark mode changes the page at once, with no reload', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => Object.assign(window, { notReloaded: true }))
  await switchToDark(page)
  await expect(page.getByRole('banner')).toHaveCSS('background-color', BLACK)
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toHaveCSS('background-color', BLACK)
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true)
})

test('dark mode is remembered after a reload and in another section, with no flash of light', async ({ page }) => {
  await page.goto('/')
  await switchToDark(page)

  // Records the mode at the moment <body> first appears, before the app's own code runs.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return
      Object.assign(window, { modeWhenBodyAppeared: document.documentElement.dataset.theme ?? 'light' })
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expectMode(page, 'dark')
  expect(await page.evaluate(() => Reflect.get(window, 'modeWhenBodyAppeared'))).toBe('dark')

  await page.getByRole('link', { name: 'Pipeline', exact: true }).click()
  await expect(page).toHaveTitle('Pipeline · Accountable')
  await expectMode(page, 'dark')
})

test('forms, dialogs, chart tooltips and messages follow dark mode', async ({ page }) => {
  await page.goto('/')
  await switchToDark(page)

  const chart = page.getByTestId('revenue-chart')
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2)
  await expect(chart.getByText(/won from/)).toHaveCSS('background-color', RAISED)

  await page.getByRole('banner').getByRole('button', { name: 'New deal' }).click()
  await expect(panel(page)).toHaveCSS('background-color', RAISED)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()

  await openDeal(page, 'Support plan renewal')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toHaveCSS('background-color', RAISED)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await panel(page).getByRole('button', { name: 'Save' }).click()
  const toast = page.getByRole('listitem').filter({ hasText: 'Deal saved' })
  await expect(toast).toHaveCSS('background-color', RAISED)
  await expect(toast).toHaveCSS('color', SEA_MIST)
})

test('switching back to light mode is remembered too', async ({ page }) => {
  await page.goto('/')
  await switchToDark(page)
  await toggle(page).click()
  await expectMode(page, 'light')
  await page.reload()
  await expectMode(page, 'light')
})

import { expect, type Locator, type Page } from '@playwright/test'

/** A table row by the text in it, such as a record's name. */
export function row(page: Page, text: string): Locator {
  return page.getByRole('row').filter({ hasText: text })
}

/** The table's data rows, without its header row. */
export function tableRows(page: Page): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('cell') })
}

/** The names in the first column, top to bottom. */
export async function firstColumn(page: Page): Promise<string[]> {
  const rows = await tableRows(page).all()
  return Promise.all(rows.map((tableRow) => tableRow.getByRole('cell').first().innerText()))
}

/**
 * The deal cards on the pipeline board, or in one of its columns. A card's role is button,
 * as are the column's other controls, so the card's own element is what tells them apart.
 */
export function dealCards(scope: Page | Locator): Locator {
  return scope.locator('article')
}

/** A date as the date inputs take it, such as 2026-03-09, counted in days from today. */
export function isoDate(daysFromToday = 0): string {
  const day = new Date()
  day.setDate(day.getDate() + daysFromToday)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** The side panel a form sits in. */
export function panel(page: Page): Locator {
  return page.getByRole('dialog')
}

export async function save(page: Page, message: string) {
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(message)).toBeVisible()
  await expect(panel(page)).toBeHidden()
}

/** Chooses an option in a searchable picker, such as Organization or Main contact. */
export async function pick(page: Page, label: string, option: string) {
  await panel(page).getByRole('combobox', { name: label }).click()
  const placeholder = label === 'Organization' ? 'Search organizations' : 'Search contacts'
  await page.getByPlaceholder(placeholder, { exact: true }).fill(option)
  await page.getByRole('option', { name: new RegExp(`^${option}`) }).first().click()
}

/** Confirms the delete dialog after checking its sentence. */
export async function confirmDelete(page: Page, title: string, sentence: string) {
  const dialog = page.getByRole('alertdialog', { name: title })
  await expect(dialog).toContainText(`${sentence} This can't be undone.`)
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog).toBeHidden()
}

/**
 * Drags with the mouse in steps, as a person would. dnd-kit needs to see the pointer move;
 * a single jump to the target isn't enough.
 */
export async function drag(page: Page, source: Locator, target: { x: number; y: number }) {
  const box = (await source.boundingBox())!
  const start = { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 20) }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 12, start.y + 12, { steps: 4 })
  await page.mouse.move(target.x, target.y, { steps: 20 })
  await page.mouse.move(target.x, target.y + 1, { steps: 2 })
  await page.mouse.up()
}

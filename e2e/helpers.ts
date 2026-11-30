import { expect, type Locator, type Page } from '@playwright/test'

/** A table row by the text in it, such as a record's name. */
export function row(page: Page, text: string): Locator {
  return page.getByRole('row').filter({ hasText: text })
}

/** The names in the first column, top to bottom. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page.locator('tbody tr td:first-child').allInnerTexts()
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

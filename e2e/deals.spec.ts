import { confirmDelete, firstColumn, panel, pick, row, save } from './helpers'
import { expect, test } from './fixtures'

const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

test('add a deal from the top bar, with the stage rules', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).first().click()
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await expect(panel(page).getByText('Enter a name.')).toBeVisible()

  await panel(page).getByLabel('Name').fill('Website rebuild')
  await pick(page, 'Organization', 'Copperleaf Retail')
  await panel(page).getByRole('combobox', { name: 'Main contact' }).click()
  await expect(page.getByRole('group', { name: 'At this organization' })).toContainText('Sofia Alvarez')
  await page.getByRole('option', { name: /^Sofia Alvarez/ }).click()

  const probability = panel(page).getByLabel('Probability of close')
  await expect(probability).toHaveValue('10')
  await panel(page).getByLabel('Stage').selectOption('Proposal')
  await expect(probability).toHaveValue('50')
  await probability.fill('60')
  await panel(page).getByLabel('Value').fill('12500')
  await expect(panel(page).getByLabel('Value')).toHaveValue('$12,500')
  await save(page, 'Deal saved')

  const added = row(page, 'Website rebuild')
  await expect(added).toContainText('Copperleaf Retail')
  await expect(added).toContainText('Sofia Alvarez')
  await expect(added).toContainText('Proposal')
  await expect(added).toContainText('$12,500')
  await expect(added).toContainText('60%')
  await expect(added).toContainText('$7,500')
  await page.reload()
  await expect(row(page, 'Website rebuild')).toBeVisible()
})

test('choosing a contact fills in an empty organization, and Won locks the probability', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).first().click()
  await pick(page, 'Main contact', 'Maya Chen')
  await expect(panel(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Brightwave Software')
  await panel(page).getByLabel('Stage').selectOption('Won')
  await expect(panel(page).getByLabel('Probability of close')).toHaveValue('100')
  await expect(panel(page).getByLabel('Probability of close')).toHaveAttribute('readonly')
  await expect(panel(page).getByLabel('Closed')).toHaveValue(todayIso())
})

test('late deals stand out, and stage and value sort in their own order', async ({ page }) => {
  await page.goto('/deals')
  const late = page.locator('tbody tr').filter({ hasText: 'Late' })
  await expect(late).toHaveCount(3)
  for (const name of ['Data migration', 'Fleet tracking rollout', 'Maintenance contract']) {
    await expect(row(page, name)).toContainText('Late')
  }

  await page.getByRole('button', { name: 'Stage' }).click()
  const byStage = await firstColumn(page)
  expect(byStage.slice(0, 2).sort()).toEqual(['Loyalty app pilot', 'Support plan renewal'])
  expect(byStage.slice(-3).sort()).toEqual(['Billing automation', 'Cold-chain sensors', 'In-store kiosks'])

  await page.getByRole('button', { name: 'Value' }).click()
  const byValue = await firstColumn(page)
  expect(byValue[0]).toBe('Support plan renewal')
  expect(byValue.at(-1)).toBe('Clinic scheduling suite')
})

test('edit and delete a deal', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Edit Support plan renewal' }).click()
  await panel(page).getByLabel('Value').fill('15000')
  await save(page, 'Deal saved')
  await expect(row(page, 'Support plan renewal')).toContainText('$15,000')

  await page.getByRole('button', { name: 'Delete Loyalty app pilot' }).click()
  await confirmDelete(page, 'Delete Loyalty app pilot?', 'Its 1 timeline entry will be deleted.')
  await expect(row(page, 'Loyalty app pilot')).toHaveCount(0)
  await page.reload()
  await expect(row(page, 'Loyalty app pilot')).toHaveCount(0)
  await expect(row(page, 'Support plan renewal')).toContainText('$15,000')
})

test('a deal’s page shows its organization and main contact, and deleting it goes back to the table', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Data migration' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Data migration' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Brightwave Software' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lucas Moreau' })).toBeVisible()
  await expect(page.getByText('Expected close')).toBeVisible()

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await confirmDelete(page, 'Delete Data migration?', 'Its 4 timeline entries will be deleted.')
  await expect(page).toHaveURL(/\/deals$/)
  await expect(row(page, 'Data migration')).toHaveCount(0)
})

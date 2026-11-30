import { confirmDelete, firstColumn, panel, row, save } from './helpers'
import { expect, test } from './fixtures'

test('add, find, edit, and keep organizations after a refresh', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  await panel(page).getByLabel('Name').fill('Acme Freight')
  await panel(page).getByLabel('Industry').fill('Logistics')
  await panel(page).getByLabel('Website').fill('acme.example')
  await save(page, 'Organization saved')
  await expect(row(page, 'Acme Freight')).toContainText('Logistics')

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('acme')
  await expect.poll(() => firstColumn(page)).toEqual(['Acme Freight'])

  await page.reload()
  await expect(row(page, 'Acme Freight')).toBeVisible()
  await expect(row(page, 'Acme Freight').getByRole('link', { name: 'acme.example' })).toHaveAttribute('href', 'https://acme.example')

  await page.getByRole('button', { name: 'Edit Acme Freight' }).click()
  await panel(page).getByLabel('Name').fill('Acme Freight Ltd')
  await save(page, 'Organization saved')
  await page.reload()
  await expect(row(page, 'Acme Freight Ltd')).toBeVisible()
})

test('sort by name, numbers and money', async ({ page }) => {
  await page.goto('/organizations')
  await expect.poll(async () => (await firstColumn(page))[0]).toBe('Brightwave Software')
  await page.getByRole('button', { name: 'Name' }).click()
  await page.getByRole('button', { name: 'Name' }).click()
  await expect.poll(async () => (await firstColumn(page))[0]).toBe('Ridgeway Logistics')
  await page.getByRole('button', { name: 'Open pipeline' }).click()
  await expect.poll(async () => (await firstColumn(page))[0]).toBe('Larkfield Financial')
  await page.getByRole('button', { name: 'Open pipeline' }).click()
  await expect.poll(() => firstColumn(page)).toEqual([
    'Northpine Health',
    'Halden Manufacturing',
    'Copperleaf Retail',
    'Brightwave Software',
    'Ridgeway Logistics',
    'Larkfield Financial',
  ])
})

test('deleting an organization keeps its contacts and deals, with no organization', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Delete Ridgeway Logistics' }).click()
  await confirmDelete(page, 'Delete Ridgeway Logistics?', 'Its 3 contacts and 4 deals will stay, with no organization.')
  await expect(row(page, 'Ridgeway Logistics')).toHaveCount(0)

  await page.getByRole('link', { name: 'Contacts', exact: true }).click()
  await expect(row(page, 'Tom Becker')).toBeVisible()
  await expect(row(page, 'Tom Becker')).not.toContainText('Ridgeway')
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await expect(row(page, 'Route planning')).toBeVisible()
  await expect(row(page, 'Route planning')).not.toContainText('Ridgeway')
})

test('an organization’s page shows its contacts and deals, and adds a contact to it', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('link', { name: 'Halden Manufacturing' }).click()
  await expect(page).toHaveTitle('Halden Manufacturing · Accountable')
  const contacts = page.getByRole('region', { name: 'Contacts' })
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(contacts).toContainText('Daniel Okafor')
  await expect(deals).toContainText('Plant floor dashboards')
  await expect(deals.getByRole('listitem').filter({ hasText: 'Maintenance contract' })).toContainText('Late')

  await page.getByRole('button', { name: 'Add contact' }).click()
  await expect(panel(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Halden Manufacturing')
  await panel(page).getByLabel('Name').fill('Ivy Chen')
  await save(page, 'Contact saved')
  await expect(contacts).toContainText('Ivy Chen')
})

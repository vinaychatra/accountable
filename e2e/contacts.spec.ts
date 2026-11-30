import { confirmDelete, firstColumn, panel, row, save, tableRows } from './helpers'
import { expect, test } from './fixtures'

test('the status tabs filter, count, and stay after a refresh', async ({ page }) => {
  await page.goto('/contacts')
  const tab = (name: string) => page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name })
  await expect(tab('All 15')).toBeVisible()
  await expect(tab('Leads 6')).toBeVisible()
  await expect(tab('Qualified 4')).toBeVisible()
  await expect(tab('Customers 5')).toBeVisible()

  await tab('Leads 6').click()
  await expect(page).toHaveURL(/status=lead/)
  await expect(tableRows(page)).toHaveCount(6)
  await page.reload()
  await expect(tab('Leads 6')).toHaveAttribute('aria-pressed', 'true')
  await expect(tableRows(page)).toHaveCount(6)

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('larkfield')
  await expect.poll(() => firstColumn(page)).toEqual(['Grace Liu', 'Hannah Lindqvist'])
})

test('a new contact starts with the chosen tab’s status', async ({ page }) => {
  await page.goto('/contacts?status=customer')
  await page.getByRole('button', { name: 'New contact' }).click()
  await expect(panel(page).getByRole('radio', { name: 'Customer' })).toHaveAttribute('aria-checked', 'true')
  await panel(page).getByLabel('Name').fill('Ada Lovelace')
  await panel(page).getByLabel('Email').fill('not an email')
  await panel(page).getByLabel('Job title').click()
  await expect(panel(page).getByText('Enter a valid email address.')).toBeVisible()
  await panel(page).getByLabel('Email').fill('ada@analytical.example')
  await save(page, 'Contact saved')
  await expect(row(page, 'Ada Lovelace')).toContainText('Customer')
  await page.reload()
  await expect(row(page, 'Ada Lovelace')).toBeVisible()
})

test('edit and delete a contact', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Edit Owen Brennan' }).click()
  await panel(page).getByLabel('Job title').fill('Head of Warehousing')
  await save(page, 'Contact saved')
  await page.reload()
  await expect(row(page, 'Owen Brennan')).toContainText('Head of Warehousing')

  await page.getByRole('button', { name: 'Delete Owen Brennan' }).click()
  await confirmDelete(page, 'Delete Owen Brennan?', 'Their 1 activity will be deleted.')
  await expect(row(page, 'Owen Brennan')).toHaveCount(0)
})

test('deleting a contact removes their activities and leaves their deals with no main contact', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Delete Marcus Reed' }).click()
  await confirmDelete(page, 'Delete Marcus Reed?', "The 1 deal they're the main contact on will stay, with no main contact.")
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await expect(row(page, 'Fleet tracking rollout')).toBeVisible()
  await expect(row(page, 'Fleet tracking rollout')).not.toContainText('Marcus')

  await page.getByRole('link', { name: 'Contacts', exact: true }).click()
  await page.getByRole('button', { name: 'Delete Grace Liu' }).click()
  await confirmDelete(page, 'Delete Grace Liu?', 'Their 2 activities will be deleted.')
  const dashboard = await (await page.request.get('/api/dashboard')).json()
  const upcoming = dashboard.follow_ups.upcoming.map((f: { description: string }) => f.description)
  expect(upcoming).not.toContain('Follow up on the Q1 pilot')
})

test('a contact’s page shows their organization and deals', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Maya Chen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Maya Chen' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Brightwave Software' })).toBeVisible()
  const deals = page.getByRole('region', { name: 'Deals as main contact' })
  for (const name of ['Platform upgrade', 'Analytics add-on', 'Support plan renewal']) await expect(deals).toContainText(name)
})

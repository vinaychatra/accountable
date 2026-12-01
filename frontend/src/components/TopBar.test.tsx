import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithApp } from '@/test/render'
import { TopBar } from './TopBar'

function renderTopBar(path = '/') {
  const onNewDeal = vi.fn()
  renderWithApp(<TopBar onNewDeal={onNewDeal} />, undefined, { path })
  return { onNewDeal }
}

describe('TopBar', () => {
  it('links to each section, in order, with the wordmark going to the dashboard', () => {
    renderTopBar()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Dashboard', '/'],
      ['Organizations', '/organizations'],
      ['Contacts', '/contacts'],
      ['Deals', '/deals'],
      ['Pipeline', '/pipeline'],
    ])
    expect(screen.getByRole('link', { name: 'Accountable' })).toHaveAttribute('href', '/')
  })

  it.each([
    ['/', 'Dashboard'],
    ['/deals', 'Deals'],
    ['/deals/4', 'Deals'],
  ])('marks the section of %s as the current page', (path, section) => {
    renderTopBar(path)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const current = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual([section])
  })

  it('ends with the mode toggle, after New deal', () => {
    renderTopBar()
    const controls = within(screen.getByRole('banner')).getAllByRole('button')
    expect(controls.slice(-2).map((control) => control.getAttribute('aria-label') ?? control.textContent)).toEqual([
      'New deal',
      'Switch to dark mode',
    ])
  })

  it('starts a new deal from anywhere', async () => {
    const user = userEvent.setup()
    const { onNewDeal } = renderTopBar('/contacts')
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    expect(onNewDeal).toHaveBeenCalledOnce()
  })
})

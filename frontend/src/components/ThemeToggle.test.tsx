import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { readTheme } from '@/lib/theme'
import { ThemeToggle } from './ThemeToggle'
import { TooltipProvider } from './ui/tooltip'

const html = document.documentElement

function renderToggle() {
  render(
    <TooltipProvider>
      <ThemeToggle />
    </TooltipProvider>,
  )
}

afterEach(() => {
  localStorage.clear()
  delete html.dataset.theme
})

describe('ThemeToggle', () => {
  it('offers dark mode in light mode', () => {
    renderToggle()
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  it('switches to dark mode and back, remembering each choice', async () => {
    const user = userEvent.setup()
    renderToggle()

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(readTheme()).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(html).not.toHaveAttribute('data-theme')
    expect(readTheme()).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  it('starts in the saved mode', () => {
    localStorage.setItem('accountable-theme', 'dark')
    renderToggle()
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it.each(['{Enter}', ' '])('works from the keyboard with %s', async (key) => {
    const user = userEvent.setup()
    renderToggle()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toHaveFocus()
    await user.keyboard(key)
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toHaveFocus()
  })
})

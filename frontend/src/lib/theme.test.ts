import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, readTheme } from './theme'

const html = document.documentElement

function blockStorage(method: 'getItem' | 'setItem') {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException('Storage is blocked', 'SecurityError')
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  delete html.dataset.theme
})

describe('theme', () => {
  it('is light when nothing is saved', () => {
    expect(readTheme()).toBe('light')
    expect(html).not.toHaveAttribute('data-theme')
  })

  it('reads back a saved dark mode, and treats anything else as light', () => {
    localStorage.setItem('accountable-theme', 'dark')
    expect(readTheme()).toBe('dark')
    localStorage.setItem('accountable-theme', 'sepia')
    expect(readTheme()).toBe('light')
  })

  it('shows and saves dark mode, then light mode', () => {
    applyTheme('dark')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(readTheme()).toBe('dark')

    applyTheme('light')
    expect(html).not.toHaveAttribute('data-theme')
    expect(readTheme()).toBe('light')
  })

  it('is light when storage cannot be read', () => {
    blockStorage('getItem')
    expect(readTheme()).toBe('light')
  })

  it('still switches mode when storage cannot be written', () => {
    blockStorage('setItem')
    expect(() => applyTheme('dark')).not.toThrow()
    expect(html).toHaveAttribute('data-theme', 'dark')
  })
})

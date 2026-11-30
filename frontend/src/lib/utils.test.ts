import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { cn, useTitle } from './utils'

describe('cn', () => {
  it('joins classes, skips missing ones, and lets a later Tailwind class win', () => {
    const hidden: string | undefined = undefined
    expect(cn('px-2 text-ink', hidden, 'px-4')).toBe('text-ink px-4')
  })
})

describe('useTitle', () => {
  it('names the browser tab after the page', () => {
    const { rerender } = renderHook(({ title }) => useTitle(title), { initialProps: { title: 'Deals' } })
    expect(document.title).toBe('Deals · Accountable')
    rerender({ title: 'Contacts' })
    expect(document.title).toBe('Contacts · Accountable')
  })

  it('shows just the app name while a page has no title yet', () => {
    renderHook(() => useTitle(undefined))
    expect(document.title).toBe('Accountable')
  })
})

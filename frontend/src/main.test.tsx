import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

describe('main', () => {
  it('starts the app in the page’s root element', async () => {
    vi.stubGlobal('fetch', fakeFetch({ '/health': { ok: true } }).fetchMock)
    document.body.innerHTML = '<div id="root"></div>'
    await import('./main')
    const root = document.getElementById('root')!
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(root).toContainElement(screen.getByRole('navigation', { name: 'Main' }))
  })
})

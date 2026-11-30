import { screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, renderWithApp } from '@/test/render'
import { ServerBanner } from './ServerBanner'

afterEach(() => vi.unstubAllGlobals())

describe('ServerBanner', () => {
  it('shows when the server cannot be reached, and goes when it answers', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    renderWithApp(<ServerBanner />)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Accountable's server isn't responding. Check the window where you ran npm run dev.",
    )

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ ok: true })))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument(), { timeout: 5000 })
  }, 10_000)
})

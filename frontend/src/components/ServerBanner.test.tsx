import { act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '@/lib/api'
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
    await act(() => queryClient.refetchQueries())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 3100))
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  }, 10_000)
})

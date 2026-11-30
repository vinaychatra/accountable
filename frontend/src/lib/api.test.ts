import { MutationObserver, QueryObserver } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, jsonResponse } from '@/test/render'
import { api, ApiError, queryClient, useServerDown } from './api'

const networkFailure = () => Promise.reject(new TypeError('Failed to fetch'))

afterEach(async () => {
  // Leave the server marked as up for the next test.
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ ok: true })))
  await api('/health')
  vi.unstubAllGlobals()
  queryClient.clear()
})

async function failure(request: Promise<unknown>): Promise<ApiError> {
  const error = await request.catch((caught: unknown) => caught)
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('api', () => {
  it('gets JSON from the backend under /api', async () => {
    const { fetchMock, calls } = fakeFetch({ '/deals': [{ id: 1 }] })
    vi.stubGlobal('fetch', fetchMock)
    expect(await api('/deals')).toEqual([{ id: 1 }])
    expect(calls).toEqual([{ method: 'GET', path: '/deals', body: undefined }])
  })

  it('sends a body as JSON with the given method', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 7 }, 201))
    vi.stubGlobal('fetch', fetchMock)
    await api('/deals', { method: 'POST', body: { name: 'Website rebuild' } })
    expect(fetchMock).toHaveBeenCalledWith('/api/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Website rebuild' }),
    })
  })

  it('answers nothing for an empty reply, such as a delete', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    expect(await api('/deals/1', { method: 'DELETE' })).toBeUndefined()
  })

  it("rejects with the backend's message and field errors", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ detail: 'Check the form.', fields: { name: 'Enter a name.' } }, 422)),
    )
    const error = await failure(api('/deals', { method: 'POST', body: {} }))
    expect(error.status).toBe(422)
    expect(error.message).toBe('Check the form.')
    expect(error.fields).toEqual({ name: 'Enter a name.' })
  })

  it('rejects with a general message when the backend gives no detail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad request', { status: 400 })))
    const error = await failure(api('/deals'))
    expect(error.status).toBe(400)
    expect(error.message).toBe('Something went wrong. Try again.')
    expect(error.fields).toEqual({})
  })

  it('treats a server error with JSON as an answer, not as the server being down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ detail: 'Database is locked.' }, 503)))
    const error = await failure(api('/deals'))
    expect(error.status).toBe(503)
    expect(error.message).toBe('Database is locked.')
  })
})

describe('the server being down', () => {
  it('is noticed when the backend cannot be reached, and cleared when it answers', async () => {
    const { result } = renderHook(() => useServerDown())
    expect(result.current).toBe(false)

    vi.stubGlobal('fetch', vi.fn().mockImplementation(networkFailure))
    const error = await failure(api('/deals'))
    expect(error.status).toBe(0)
    expect(error.message).toBe("Accountable's server isn't responding.")
    await waitFor(() => expect(result.current).toBe(true))

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])))
    await api('/deals')
    await waitFor(() => expect(result.current).toBe(false))
  })

  it("is noticed when the dev server's proxy answers a server error without JSON", async () => {
    const { result } = renderHook(() => useServerDown())
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad gateway', { status: 502 })))
    expect((await failure(api('/deals'))).status).toBe(0)
    await waitFor(() => expect(result.current).toBe(true))
  })
})

describe('queryClient', () => {
  const load = (path: string) => queryClient.fetchQuery({ queryKey: [path], queryFn: () => api(path), retryDelay: 0 })

  it('tries a request once more after a network error', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(networkFailure)
      .mockResolvedValue(jsonResponse(['deal']))
    vi.stubGlobal('fetch', fetchMock)
    expect(await load('/deals')).toEqual(['deal'])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gives up after a second network error', async () => {
    const fetchMock = vi.fn().mockImplementation(networkFailure)
    vi.stubGlobal('fetch', fetchMock)
    expect((await failure(load('/deals'))).status).toBe(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('never retries an answer such as Not found', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ detail: 'Not found' }, 404))
    vi.stubGlobal('fetch', fetchMock)
    expect((await failure(load('/deals/9'))).status).toBe(404)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  /** A query shown on screen, and how many times it has loaded. */
  async function shown(queryKey: unknown[]) {
    const queryFn = vi.fn().mockResolvedValue('data')
    const observer = new QueryObserver(queryClient, { queryKey, queryFn })
    const stop = observer.subscribe(() => {})
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1))
    return { queryFn, stop }
  }

  async function change(meta?: Record<string, unknown>) {
    await new MutationObserver(queryClient, { mutationFn: async () => 'saved', meta }).mutate()
  }

  it('reloads what is shown after a change, except a delete’s linked-record count', async () => {
    const deals = await shown(['deals'])
    const impact = await shown(['delete-impact', 'deal', 1])
    await change()
    await waitFor(() => expect(deals.queryFn).toHaveBeenCalledTimes(2))
    expect(impact.queryFn).toHaveBeenCalledTimes(1)
    deals.stop()
    impact.stop()
  })

  it('leaves the board alone after a card move, which answers with the whole board', async () => {
    const board = await shown(['pipeline'])
    const deals = await shown(['deals'])
    await change({ answersWithBoard: true })
    await waitFor(() => expect(deals.queryFn).toHaveBeenCalledTimes(2))
    expect(board.queryFn).toHaveBeenCalledTimes(1)

    await change()
    await waitFor(() => expect(board.queryFn).toHaveBeenCalledTimes(2))
    board.stop()
    deals.stop()
  })
})

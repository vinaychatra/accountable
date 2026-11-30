import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '@/lib/api'
import { jsonResponse } from '@/test/render'
import { useMoveDeal, usePipeline } from './api'
import type { Board } from './board'

// Boards told apart by a label; the hook only stores and swaps them.
const board = (label: string) => ({ label }) as unknown as Board
const shown = () => (queryClient.getQueryData(['pipeline']) as { label: string } | undefined)?.label

// Each move request waits until the test answers it.
let answers: ((response: Response) => void)[]

beforeEach(() => {
  answers = []
  vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => answers.push(resolve)))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // The board is on screen (see dropFirstCard), and only reloads when told to.
  queryClient.setQueryDefaults(['pipeline'], { staleTime: Infinity })
  queryClient.setQueryData(['pipeline'], board('before'))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  queryClient.clear()
})

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

function dropFirstCard() {
  // The board is observed, as on the pipeline page, so a reload asks the backend.
  const { result } = renderHook(() => ({ move: useMoveDeal(), board: usePipeline() }), { wrapper })
  const move = { stage: 'new' as const, before_id: null, after_id: null }
  act(() => result.current.move.mutate({ dealId: 1, ...move, next: board('first dropped') }))
  return {
    dropSecondCard: () => act(() => result.current.move.mutate({ dealId: 2, ...move, next: board('both dropped') })),
  }
}

async function answer(index: number, response: Response) {
  await waitFor(() => expect(answers[index]).toBeDefined())
  await act(async () => answers[index](response))
}

describe('moving cards faster than they save', () => {
  it('keeps the second card where it was dropped when the first answer comes back', async () => {
    const { dropSecondCard } = dropFirstCard()
    dropSecondCard()
    await waitFor(() => expect(shown()).toBe('both dropped'))
    await answer(0, jsonResponse(board('saved first only')))
    expect(shown()).toBe('both dropped')
    await answer(1, jsonResponse(board('saved both')))
    await waitFor(() => expect(shown()).toBe('saved both'))
  })

  it("doesn't undo the second card when the first move fails, and reloads the board at the end", async () => {
    const { dropSecondCard } = dropFirstCard()
    dropSecondCard()
    await waitFor(() => expect(shown()).toBe('both dropped'))
    await answer(0, jsonResponse({ detail: 'Something went wrong.' }, 500))
    expect(shown()).toBe('both dropped')
    await answer(1, jsonResponse(board('saved second only')))
    // Then the board is reloaded, which asks the backend once more.
    await waitFor(() => expect(answers).toHaveLength(3))
    await answer(2, jsonResponse(board('reloaded')))
    await waitFor(() => expect(shown()).toBe('reloaded'))
  })

  it('puts a single failed move back where it was', async () => {
    dropFirstCard()
    await waitFor(() => expect(shown()).toBe('first dropped'))
    await answer(0, jsonResponse({ detail: 'Something went wrong.' }, 500))
    await waitFor(() => expect(shown()).toBe('before'))
  })
})

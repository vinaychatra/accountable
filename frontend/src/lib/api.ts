import { MutationCache, QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

/** A linked record, as the API gives it: `{id, name}`. */
export type Link = { id: number; name: string }

export class ApiError extends Error {
  status: number
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// Whether the backend is reachable. The server banner shows while it isn't.
let serverDown = false
const listeners = new Set<() => void>()

function setServerDown(down: boolean) {
  if (down === serverDown) return
  serverDown = down
  listeners.forEach((listener) => listener())
}

export function useServerDown(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => serverDown,
  )
}

const UNREACHABLE = "Accountable's server isn't responding."

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    setServerDown(true)
    throw new ApiError(0, UNREACHABLE)
  }
  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false
  if (response.status >= 500 && !isJson) {
    // The dev server's proxy answers like this when the backend has stopped.
    setServerDown(true)
    throw new ApiError(0, UNREACHABLE)
  }
  setServerDown(false)
  const data = isJson ? await response.json() : undefined
  if (!response.ok) {
    throw new ApiError(response.status, data?.detail ?? 'Something went wrong. Try again.', data?.fields ?? {})
  }
  return data as T
}

export const queryClient: QueryClient = new QueryClient({
  // After any successful change, every query refetches, so no section needs to know
  // which screens show its data. One user's data is small, so this is cheap.
  // A delete's "what's linked" count is left out: its record may be gone. So is the board after
  // a card move (`meta.answersWithBoard`): the move's answer is the whole board, and a refetch
  // could land while another move is still saving and put that card back.
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _result, mutation) =>
      queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] !== 'delete-impact' && !(mutation.meta?.answersWithBoard && query.queryKey[0] === 'pipeline'),
      }),
  }),
  defaultOptions: {
    queries: {
      // Retry once after a network error, never after a 4xx: those are answers.
      retry: (failures, error) => error instanceof ApiError && error.status === 0 && failures < 1,
    },
    mutations: { retry: false },
  },
})

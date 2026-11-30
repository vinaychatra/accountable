import { MutationCache, QueryClient, type MutationMeta, type QueryKey } from '@tanstack/react-query'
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
const serverDownListeners = new Set<() => void>()

function setServerDown(down: boolean) {
  if (down === serverDown) return
  serverDown = down
  serverDownListeners.forEach((listener) => listener())
}

export function useServerDown(): boolean {
  return useSyncExternalStore(
    (listener) => {
      serverDownListeners.add(listener)
      return () => serverDownListeners.delete(listener)
    },
    () => serverDown,
  )
}

const UNREACHABLE = "Accountable's server isn't responding."

type RequestOptions = { method?: string; body?: unknown }

function unreachable(): ApiError {
  setServerDown(true)
  return new ApiError(0, UNREACHABLE)
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw unreachable()
  }
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options)
  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false
  // The dev server's proxy answers a 5xx without JSON when the backend has stopped.
  if (response.status >= 500 && !isJson) throw unreachable()
  setServerDown(false)
  const data = isJson ? await response.json() : undefined
  if (!response.ok) {
    throw new ApiError(response.status, data?.detail ?? 'Something went wrong. Try again.', data?.fields ?? {})
  }
  return data as T
}

/**
 * After any successful change, every query refetches, so no section needs to know
 * which screens show its data. One user's data is small, so this is cheap.
 * A delete's "what's linked" count is left out: its record may be gone. So is the board after
 * a card move (`meta.answersWithBoard`): the move's answer is the whole board, and a refetch
 * could land while another move is still saving and put that card back.
 */
function refetchesAfterChange(query: { queryKey: QueryKey }, mutation: { meta?: MutationMeta }): boolean {
  if (query.queryKey[0] === 'delete-impact') return false
  return !(mutation.meta?.answersWithBoard && query.queryKey[0] === 'pipeline')
}

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _result, mutation) =>
      queryClient.invalidateQueries({ predicate: (query) => refetchesAfterChange(query, mutation) }),
  }),
  defaultOptions: {
    queries: {
      // Retry once after a network error, never after a 4xx: those are answers.
      retry: (failures, error) => error instanceof ApiError && error.status === 0 && failures < 1,
    },
    mutations: { retry: false },
  },
})

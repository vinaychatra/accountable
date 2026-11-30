import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { TooltipProvider } from '@/components/ui/tooltip'

/** Tests check one answer at a time, so a failed request isn't retried. */
function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

/** Renders with the providers the app has: data, routes and tooltips, starting at `path`. */
export function renderWithApp(ui: ReactNode, client = testQueryClient(), { path = '/' }: { path?: string } = {}) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <TooltipProvider>{ui}</TooltipProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

/** A fake backend: answers each path with the given JSON, and records what was sent. */
export function fakeFetch(routes: Record<string, unknown | ((body: unknown) => Response)>) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const fetchMock = async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(/^\/api/, '')
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method, path, body })
    const route = routes[`${method} ${path}`] ?? routes[path]
    if (route === undefined) return jsonResponse({ detail: 'Not found' }, 404)
    if (typeof route === 'function') return route(body)
    return jsonResponse(route)
  }
  return { fetchMock, calls }
}

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}

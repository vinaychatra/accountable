import { useMutation, useQuery } from '@tanstack/react-query'
import { api, type Link } from '@/lib/api'
import type { StageKey } from '@/lib/stages'
import type { TimelineEntry } from '@/activities/api'

export type Deal = {
  id: number
  name: string
  stage: StageKey
  value: number
  probability: number
  expected: number
  close_date: string | null
  is_late: boolean
  position: number
  organization: Link | null
  contact: Link | null
}
export type DealDetail = Deal & { timeline: TimelineEntry[] }
export type DealInput = {
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: StageKey
  value: number
  probability: number
  close_date: string | null
}

export function useDeals() {
  return useQuery({ queryKey: ['deals'], queryFn: () => api<Deal[]>('/deals') })
}

export function useDeal(id: number, enabled = true) {
  return useQuery({ queryKey: ['deal', id], queryFn: () => api<DealDetail>(`/deals/${id}`), enabled, retry: false })
}

export function useSaveDeal() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: DealInput }) =>
      api<Deal>(id ? `/deals/${id}` : '/deals', { method: id ? 'PUT' : 'POST', body: input }),
  })
}

export function useDeleteDeal() {
  return useMutation({ mutationFn: (id: number) => api<void>(`/deals/${id}`, { method: 'DELETE' }) })
}

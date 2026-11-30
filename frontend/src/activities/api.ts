import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ActivityType, StageKey } from '@/lib/stages'

export type TimelineEntry = {
  id: number
  type: ActivityType
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
  follow_up_state: 'overdue' | 'upcoming' | 'later' | 'done' | null
  from_stage: StageKey | null
  to_stage: StageKey | null
  /** The contact or deal it was logged on. */
  on: { kind: 'contact' | 'deal'; id: number; name: string }
}

export const recordPath = (on: TimelineEntry['on']) => `/${on.kind === 'deal' ? 'deals' : 'contacts'}/${on.id}`

export type ActivityInput = {
  type: Exclude<ActivityType, 'stage_change'>
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
}

export function useLogActivity() {
  return useMutation({
    mutationFn: (
      input: Omit<ActivityInput, 'occurred_at'> & { occurred_at: string | null; contact_id?: number; deal_id?: number },
    ) => api<TimelineEntry>('/activities', { method: 'POST', body: input }),
  })
}

export function useUpdateActivity() {
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ActivityInput }) =>
      api<TimelineEntry>(`/activities/${id}`, { method: 'PUT', body: input }),
  })
}

export function useMarkDone() {
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api<TimelineEntry>(`/activities/${id}/done`, { method: 'PUT', body: { done } }),
  })
}

export function useDeleteActivity() {
  return useMutation({ mutationFn: (id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }) })
}

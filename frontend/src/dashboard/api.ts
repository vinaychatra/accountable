import { useQuery } from '@tanstack/react-query'
import type { TimelineEntry } from '@/activities/api'
import { api } from '@/lib/api'
import type { StageKey } from '@/lib/stages'

export type FollowUp = TimelineEntry & { days: number }

export type Dashboard = {
  headline: {
    revenue_this_month: number
    won_this_month: number
    revenue_last_month: number
    won_last_month: number
    open_value: number
    open_count: number
    open_expected: number
  }
  months: { month: string; revenue: number; won: number; lost: number }[]
  funnel: { stage: StageKey; label: string; value: number; count: number; share: number | null }[]
  follow_ups: { overdue: FollowUp[]; upcoming: FollowUp[] }
  recent: TimelineEntry[]
}

export function useDashboard() {
  return useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })
}

// How stages, statuses and activity types look. Their rules (probabilities, which stages
// are open) come from the backend's /api/meta, through useMeta().
import { useQuery } from '@tanstack/react-query'
import { ArrowRightLeft, Mail, Phone, StickyNote, type LucideIcon } from 'lucide-react'
import { api } from './api'

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

export type Look = { label: string; fill: string; text: string; tint: string }

export const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const STAGES: Record<StageKey, Look> = {
  new: { label: 'New', fill: '#06D6A0', text: '#047857', tint: '#DAF9F1' },
  qualified: { label: 'Qualified', fill: '#FFC145', text: '#8A5A00', tint: '#FFF6E3' },
  proposal: { label: 'Proposal', fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9' },
  negotiation: { label: 'Negotiation', fill: '#118AB2', text: '#0B6E8E', tint: '#DBEDF3' },
  won: { label: 'Won', fill: '#073B4C', text: '#073B4C', tint: '#DAE2E4' },
  lost: { label: 'Lost', fill: '#7E969D', text: '#4F6D77', tint: '#ECEFF0' },
}

export const STATUS_ORDER: Status[] = ['lead', 'qualified', 'customer']

export const STATUSES: Record<Status, Look> = {
  lead: { label: 'Lead', fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9' },
  qualified: { label: 'Qualified', fill: '#FFC145', text: '#8A5A00', tint: '#FFF6E3' },
  customer: { label: 'Customer', fill: '#06D6A0', text: '#047857', tint: '#DAF9F1' },
}

export const ACTIVITY_TYPES: Record<ActivityType, Look & { icon: LucideIcon }> = {
  note: { label: 'Note', fill: '#FFC145', text: '#8A5A00', tint: '#FFF6E3', icon: StickyNote },
  call: { label: 'Call', fill: '#06D6A0', text: '#047857', tint: '#DAF9F1', icon: Phone },
  email: { label: 'Email', fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9', icon: Mail },
  stage_change: { label: 'Stage change', fill: '#118AB2', text: '#0B6E8E', tint: '#DBEDF3', icon: ArrowRightLeft },
}

/** Won and lost deals are closed, and carry the date they closed. */
export const isClosedStage = (stage: StageKey) => stage === 'won' || stage === 'lost'

export type StageRule = { key: StageKey; label: string; probability: number; open: boolean }
export type Meta = {
  stages: StageRule[]
  statuses: { key: Status; label: string }[]
  activity_types: { key: Exclude<ActivityType, 'stage_change'>; label: string }[]
}

export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: () => api<Meta>('/meta'), staleTime: Infinity })
}

export function stageRule(meta: Meta, stage: StageKey): StageRule {
  return meta.stages.find((rule) => rule.key === stage)!
}

// How stages, statuses and activity types look. Their rules (probabilities, which stages
// are open) come from the backend's /api/meta, through useMeta().
import { useQuery } from '@tanstack/react-query'
import { ArrowRightLeft, Mail, Phone, StickyNote, type LucideIcon } from 'lucide-react'
import { api } from './api'

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

export type Look = { label: string; fill: string; text: string; tint: string }

type Tones = Omit<Look, 'label'>

// Each color's fill, text shade and pill tint, from index.css, so they follow the mode.
const SEA: Tones = { fill: 'var(--color-sea)', text: 'var(--color-sea-text)', tint: 'var(--color-sea-tint)' }
const MARIGOLD: Tones = {
  fill: 'var(--color-marigold)',
  text: 'var(--color-marigold-text)',
  tint: 'var(--color-marigold-tint)',
}
const CORAL: Tones = { fill: 'var(--color-coral)', text: 'var(--color-coral-text)', tint: 'var(--color-coral-tint)' }
const CERULEAN: Tones = {
  fill: 'var(--color-cerulean)',
  text: 'var(--color-cerulean-text)',
  tint: 'var(--color-cerulean-tint)',
}
const WON: Tones = { fill: 'var(--color-won)', text: 'var(--color-won-text)', tint: 'var(--color-won-tint)' }
const SLATE: Tones = { fill: 'var(--color-slate)', text: 'var(--color-muted)', tint: 'var(--color-slate-tint)' }

export const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const STAGES: Record<StageKey, Look> = {
  new: { label: 'New', ...SEA },
  qualified: { label: 'Qualified', ...MARIGOLD },
  proposal: { label: 'Proposal', ...CORAL },
  negotiation: { label: 'Negotiation', ...CERULEAN },
  won: { label: 'Won', ...WON },
  lost: { label: 'Lost', ...SLATE },
}

export const STATUS_ORDER: Status[] = ['lead', 'qualified', 'customer']

export const STATUSES: Record<Status, Look> = {
  lead: { label: 'Lead', ...CORAL },
  qualified: { label: 'Qualified', ...MARIGOLD },
  customer: { label: 'Customer', ...SEA },
}

export const ACTIVITY_TYPES: Record<ActivityType, Look & { icon: LucideIcon }> = {
  note: { label: 'Note', ...MARIGOLD, icon: StickyNote },
  call: { label: 'Call', ...SEA, icon: Phone },
  email: { label: 'Email', ...CORAL, icon: Mail },
  stage_change: { label: 'Stage change', ...CERULEAN, icon: ArrowRightLeft },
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

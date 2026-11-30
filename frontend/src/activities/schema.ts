import { z } from 'zod'
import { nowInput } from '@/lib/format'

/** The activity types a user can log or edit. Stage changes are recorded by the app, never by hand. */
export const LOGGABLE_TYPES = ['note', 'call', 'email'] as const

export const activitySchema = z.object({
  type: z.enum(LOGGABLE_TYPES),
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description.')
    .max(5000, 'Keep the description to 5,000 characters or fewer.'),
  occurred_at: z
    .string()
    .min(1, 'Enter when it happened.')
    .refine((value) => value <= nowInput(new Date(Date.now() + 60_000)), "This can't be in the future."),
  follow_up_date: z.string(),
  follow_up_done: z.boolean(),
})

export type ActivityValues = z.infer<typeof activitySchema>

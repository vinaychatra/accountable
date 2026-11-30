import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { errorProps, Field, FormSheet, showSaveError } from '@/components/FormSheet'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { nowInput } from '@/lib/format'
import { ACTIVITY_TYPES } from '@/lib/stages'
import { type ActivityInput, type TimelineEntry, useUpdateActivity } from './api'

export const KINDS = ['note', 'call', 'email'] as const

export const activitySchema = z.object({
  type: z.enum(KINDS),
  description: z.string().trim().min(1, 'Enter a description.').max(5000, 'Keep the description to 5,000 characters or fewer.'),
  occurred_at: z
    .string()
    .min(1, 'Enter when it happened.')
    .refine((value) => value <= nowInput(new Date(Date.now() + 60_000)), "This can't be in the future."),
  follow_up_date: z.string(),
  follow_up_done: z.boolean(),
})

type Values = z.infer<typeof activitySchema>

/** Editing a note, call or email. It stays on the contact or deal it was logged on. */
export function ActivityForm({ entry, onOpenChange }: { entry: TimelineEntry | null; onOpenChange: (open: boolean) => void }) {
  const save = useUpdateActivity()
  const form = useForm<Values>({ resolver: zodResolver(activitySchema), mode: 'onTouched' })
  const { register, handleSubmit, reset, setError, control, formState } = form
  const errors = formState.errors
  // Read here so the form tracks which fields changed: an unchanged time is sent back with its seconds.
  void formState.dirtyFields

  useEffect(() => {
    if (entry && entry.type !== 'stage_change') {
      reset({
        type: entry.type,
        description: entry.description,
        occurred_at: entry.occurred_at.slice(0, 16),
        follow_up_date: entry.follow_up_date ?? '',
        follow_up_done: entry.follow_up_done,
      })
    }
  }, [entry, reset])

  const submit = handleSubmit(async (values) => {
    if (!entry) return
    // The field shows minutes only. Unchanged, the time keeps its seconds, so the entry keeps its place in the timeline.
    const occurred_at = form.formState.dirtyFields.occurred_at ? values.occurred_at : entry.occurred_at
    const input: ActivityInput = { ...values, occurred_at, follow_up_date: values.follow_up_date || null }
    try {
      await save.mutateAsync({ id: entry.id, input })
      toast.success('Activity saved')
      onOpenChange(false)
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof Values, { message }), 'activity')
    }
  })

  return (
    <FormSheet open={entry !== null} onOpenChange={onOpenChange} title="Edit activity" dirty={formState.isDirty} saving={save.isPending} onSubmit={submit}>
      <div className="pb-5">
        <p id="activity-type-label" className="mb-1.5 text-[13px] font-semibold">
          Type
        </p>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <ToggleGroup type="single" aria-labelledby="activity-type-label" value={field.value} onValueChange={(value) => value && field.onChange(value)}>
              {KINDS.map((kind) => (
                <ToggleGroupItem key={kind} value={kind}>
                  {ACTIVITY_TYPES[kind].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        />
      </div>
      <Field label="Description" htmlFor="activity-description" required error={errors.description?.message}>
        <Textarea rows={4} {...errorProps('activity-description', errors.description?.message)} {...register('description')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="When it happened" htmlFor="activity-when" required error={errors.occurred_at?.message}>
          <Input type="datetime-local" max={nowInput()} {...errorProps('activity-when', errors.occurred_at?.message)} {...register('occurred_at')} />
        </Field>
        <Field label="Follow-up" htmlFor="activity-follow-up" error={errors.follow_up_date?.message}>
          <Input type="date" {...errorProps('activity-follow-up', errors.follow_up_date?.message)} {...register('follow_up_date')} />
        </Field>
      </div>
      <Controller
        control={control}
        name="follow_up_done"
        render={({ field }) => (
          <label className="flex items-center gap-2.5 font-medium">
            <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
            Done
          </label>
        )}
      />
    </FormSheet>
  )
}

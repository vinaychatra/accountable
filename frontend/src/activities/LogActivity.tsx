import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { errorProps, Field, showSaveError } from '@/components/FormSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { nowInput } from '@/lib/format'
import { ACTIVITY_TYPES } from '@/lib/stages'
import { useLogActivity } from './api'
import { type ActivityValues, activitySchema, LOGGABLE_TYPES } from './schema'

const blankActivity = (): ActivityValues => ({
  type: 'note',
  description: '',
  occurred_at: nowInput(),
  follow_up_date: '',
  follow_up_done: false,
})

// How often the untouched "When it happened" field catches up with the clock.
const CLOCK_TICK_MS = 15_000

/** The "Log activity" box at the top of a timeline: a note, call or email on this contact or deal. */
export function LogActivity({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const log = useLogActivity()
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: blankActivity(),
    mode: 'onSubmit',
  })
  const { register, handleSubmit, reset, resetField, setError, control, formState } = form
  const errors = formState.errors
  // Read here so the form tracks it: whether the user changed "When it happened".
  const timeChanged = Boolean(formState.dirtyFields.occurred_at)

  // While the user hasn't changed it, the field keeps showing the current time.
  useEffect(() => {
    if (timeChanged) return
    const timer = setInterval(() => resetField('occurred_at', { defaultValue: nowInput() }), CLOCK_TICK_MS)
    return () => clearInterval(timer)
  }, [timeChanged, resetField])

  const submit = handleSubmit(async (values) => {
    // Untouched, the time is left to the backend, which stamps the moment it's saved, to the second.
    const occurred_at = form.formState.dirtyFields.occurred_at ? values.occurred_at : null
    try {
      await log.mutateAsync({ ...values, occurred_at, follow_up_date: values.follow_up_date || null, ...on })
      reset(blankActivity())
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof ActivityValues, { message }), 'activity')
    }
  })

  return (
    <form onSubmit={submit} noValidate aria-label="Log activity" className="rounded-card bg-page p-4">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <ToggleGroup
            type="single"
            aria-label="Type"
            value={field.value}
            onValueChange={(value) => value && field.onChange(value)}
            className="bg-white"
          >
            {LOGGABLE_TYPES.map((type) => {
              const Icon = ACTIVITY_TYPES[type].icon
              return (
                <ToggleGroupItem key={type} value={type} className="data-[state=on]:bg-page">
                  <Icon className="size-3.5" aria-hidden />
                  {ACTIVITY_TYPES[type].label}
                </ToggleGroupItem>
              )
            })}
          </ToggleGroup>
        )}
      />
      <Field label="Description" htmlFor="log-description" error={errors.description?.message} className="mt-3">
        <Textarea
          rows={2}
          className="min-h-16"
          placeholder="What happened?"
          {...errorProps('log-description', errors.description?.message)}
          {...register('description')}
        />
      </Field>
      <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
        <Field label="When it happened" htmlFor="log-when" error={errors.occurred_at?.message}>
          <Input
            type="datetime-local"
            max={nowInput()}
            {...errorProps('log-when', errors.occurred_at?.message)}
            {...register('occurred_at')}
          />
        </Field>
        <Field label="Follow-up" htmlFor="log-follow-up" error={errors.follow_up_date?.message}>
          <Input
            type="date"
            {...errorProps('log-follow-up', errors.follow_up_date?.message)}
            {...register('follow_up_date')}
          />
        </Field>
        <Button type="submit" disabled={log.isPending} className="mt-[26px]">
          Log activity
        </Button>
      </div>
    </form>
  )
}

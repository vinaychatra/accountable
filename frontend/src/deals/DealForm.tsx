import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { NumericFormat } from 'react-number-format'
import { toast } from 'sonner'
import { z } from 'zod'
import { errorProps, Field, FormSheet, showSaveError } from '@/components/FormSheet'
import { Input, Select } from '@/components/ui/input'
import { ContactPicker } from '@/contacts/ContactPicker'
import { todayIso } from '@/lib/format'
import { type Meta, STAGE_ORDER, STAGES, type StageKey, stageRule, useMeta } from '@/lib/stages'
import { OrganizationPicker } from '@/organizations/OrganizationPicker'
import { type Deal, type DealInput, useSaveDeal } from './api'

const AMOUNT = 'Enter an amount from $0 to $1,000,000,000.'
const PERCENT = 'Enter a number from 0 to 100.'

const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(200, 'Keep the name to 200 characters or fewer.'),
    organization_id: z.number().nullable(),
    contact_id: z.number().nullable(),
    stage: z.enum(STAGE_ORDER),
    value: z.number({ error: AMOUNT }).int(AMOUNT).min(0, AMOUNT).max(1_000_000_000, AMOUNT).nullable(),
    probability: z.number({ error: PERCENT }).int(PERCENT).min(0, PERCENT).max(100, PERCENT),
    close_date: z.string(),
  })
  .refine((values) => !isClosed(values.stage) || values.close_date !== '', {
    path: ['close_date'],
    message: 'A won or lost deal needs a close date.',
  })

type Values = z.infer<typeof schema>

const isClosed = (stage: StageKey) => stage === 'won' || stage === 'lost'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal?: Deal
  /** Starting values for a new deal: the column's stage, or the organization or contact it's added from. */
  initial?: { stage?: StageKey; organizationId?: number; contactId?: number }
}

export function DealForm(props: Props) {
  const { data: meta } = useMeta()
  // The stage rules come from the backend, so the form waits for them.
  if (!meta) return null
  return <DealFormFields {...props} meta={meta} />
}

function DealFormFields({ open, onOpenChange, deal, initial, meta }: Props & { meta: Meta }) {
  const save = useSaveDeal()
  const form = useForm<Values>({ resolver: zodResolver(schema), mode: 'onTouched' })
  const { register, handleSubmit, reset, setError, setValue, control, watch, formState } = form
  const errors = formState.errors
  const stage = watch('stage') ?? 'new'
  const organizationId = watch('organization_id') ?? null

  useEffect(() => {
    if (!open) return
    const startStage = deal?.stage ?? initial?.stage ?? 'new'
    reset({
      name: deal?.name ?? '',
      organization_id: deal ? (deal.organization?.id ?? null) : (initial?.organizationId ?? null),
      contact_id: deal ? (deal.contact?.id ?? null) : (initial?.contactId ?? null),
      stage: startStage,
      value: deal ? deal.value : null,
      probability: deal?.probability ?? stageRule(meta, startStage).probability,
      close_date: deal?.close_date ?? (isClosed(startStage) ? todayIso() : ''),
    })
  }, [open, deal, initial, meta, reset])

  // Choosing a stage fills in its usual probability. Won and Lost also set the close date to today,
  // as dragging a card there does. Both can still be changed before saving.
  const chooseStage = (next: StageKey) => {
    setValue('stage', next, { shouldDirty: true })
    setValue('probability', stageRule(meta, next).probability, { shouldDirty: true, shouldValidate: true })
    if (isClosed(next) && next !== deal?.stage) setValue('close_date', todayIso(), { shouldDirty: true, shouldValidate: true })
  }

  const submit = handleSubmit(async (values) => {
    const input: DealInput = { ...values, value: values.value ?? 0, close_date: values.close_date || null }
    try {
      await save.mutateAsync({ id: deal?.id, input })
      toast.success('Deal saved')
      onOpenChange(false)
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof Values, { message }), 'deal')
    }
  })

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? 'Edit deal' : 'New deal'}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submit}
    >
      <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
        <Input {...errorProps('deal-name', errors.name?.message)} {...register('name')} autoFocus />
      </Field>
      <Field label="Organization" htmlFor="deal-organization" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <OrganizationPicker id="deal-organization" value={field.value} onChange={field.onChange} invalid={Boolean(errors.organization_id)} />
          )}
        />
      </Field>
      <Field label="Main contact" htmlFor="deal-contact" error={errors.contact_id?.message}>
        <Controller
          control={control}
          name="contact_id"
          render={({ field }) => (
            <ContactPicker
              id="deal-contact"
              value={field.value}
              organizationId={organizationId}
              onChange={(contact) => {
                field.onChange(contact?.id ?? null)
                // Choosing a contact when the organization is empty fills in theirs.
                if (contact?.organization && organizationId === null) {
                  setValue('organization_id', contact.organization.id, { shouldDirty: true })
                }
              }}
            />
          )}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Stage" htmlFor="deal-stage" error={errors.stage?.message}>
          <Select id="deal-stage" value={stage} onChange={(event) => chooseStage(event.target.value as StageKey)}>
            {STAGE_ORDER.map((key) => (
              <option key={key} value={key}>
                {STAGES[key].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Probability of close" htmlFor="deal-probability" error={errors.probability?.message}>
          <div className="relative">
            <Input
              type="number"
              min={0}
              max={100}
              step={1}
              readOnly={isClosed(stage)}
              className="pr-8 read-only:bg-page read-only:text-muted"
              {...errorProps('deal-probability', errors.probability?.message)}
              {...register('probability', { valueAsNumber: true })}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden>
              %
            </span>
          </div>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Value" htmlFor="deal-value" error={errors.value?.message}>
          <Controller
            control={control}
            name="value"
            render={({ field }) => (
              <NumericFormat
                customInput={Input}
                {...errorProps('deal-value', errors.value?.message)}
                inputMode="numeric"
                prefix="$"
                thousandSeparator=","
                decimalScale={0}
                allowNegative={false}
                placeholder="$0"
                value={field.value ?? ''}
                onValueChange={(values) => field.onChange(values.floatValue ?? null)}
                onBlur={field.onBlur}
                name={field.name}
              />
            )}
          />
        </Field>
        <Field
          label={isClosed(stage) ? 'Closed' : 'Expected close'}
          htmlFor="deal-close"
          required={isClosed(stage)}
          error={errors.close_date?.message}
        >
          <Input type="date" {...errorProps('deal-close', errors.close_date?.message)} {...register('close_date')} />
        </Field>
      </div>
    </FormSheet>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { errorProps, Field, FormSheet, showSaveError, useFillOnOpen } from '@/components/FormSheet'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { STATUS_ORDER, STATUSES, type Status } from '@/lib/stages'
import { OrganizationPicker } from '@/organizations/OrganizationPicker'
import { type Contact, type ContactInput, useSaveContact } from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200, 'Keep the name to 200 characters or fewer.'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.email().safeParse(value).success, 'Enter a valid email address.'),
  phone: z.string().trim().max(100, 'Keep this to 100 characters or fewer.'),
  job_title: z.string().trim().max(200, 'Keep this to 200 characters or fewer.'),
  organization_id: z.number().nullable(),
  status: z.enum(STATUS_ORDER),
})

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact?: Contact
  /** Starting values for a new contact, such as the organization whose page it's added from. */
  initial?: { organizationId?: number; status?: Status }
}

/** The contact being edited as it is, or a new contact with the given starting values. */
function startingValues(contact: Contact | undefined, initial: Props['initial']): ContactInput {
  return contact ? currentValues(contact) : newContactValues(initial)
}

function currentValues(contact: Contact): ContactInput {
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id: contact.organization?.id ?? null,
    status: contact.status,
  }
}

function newContactValues(initial: Props['initial']): ContactInput {
  return {
    name: '',
    email: '',
    phone: '',
    job_title: '',
    organization_id: initial?.organizationId ?? null,
    status: initial?.status ?? 'lead',
  }
}

export function ContactForm({ open, onOpenChange, contact, initial }: Props) {
  const save = useSaveContact()
  const form = useForm<ContactInput>({ resolver: zodResolver(schema), mode: 'onTouched' })
  const { register, handleSubmit, reset, setError, control, formState } = form
  const errors = formState.errors

  useFillOnOpen(open, () => reset(startingValues(contact, initial)))

  const submit = handleSubmit(async (input) => {
    try {
      await save.mutateAsync({ id: contact?.id, input })
      toast.success('Contact saved')
      onOpenChange(false)
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof ContactInput, { message }), 'contact')
    }
  })

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? 'Edit contact' : 'New contact'}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submit}
      focusOnOpen="contact-name"
    >
      <Field label="Name" htmlFor="contact-name" required error={errors.name?.message}>
        <Input {...errorProps('contact-name', errors.name?.message)} {...register('name')} />
      </Field>
      <div className="pb-5">
        <p id="contact-status-label" className="mb-1.5 text-[13px] font-semibold">
          Status
        </p>
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <ToggleGroup
              type="single"
              aria-labelledby="contact-status-label"
              value={field.value}
              onValueChange={(value) => value && field.onChange(value)}
            >
              {STATUS_ORDER.map((status) => (
                <ToggleGroupItem key={status} value={status}>
                  {STATUSES[status].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        />
      </div>
      <Field label="Organization" htmlFor="contact-organization" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <OrganizationPicker
              id="contact-organization"
              value={field.value}
              onChange={field.onChange}
              invalid={Boolean(errors.organization_id)}
            />
          )}
        />
      </Field>
      <Field label="Job title" htmlFor="contact-job" error={errors.job_title?.message}>
        <Input {...errorProps('contact-job', errors.job_title?.message)} {...register('job_title')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <Input type="email" {...errorProps('contact-email', errors.email?.message)} {...register('email')} />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <Input type="tel" {...errorProps('contact-phone', errors.phone?.message)} {...register('phone')} />
        </Field>
      </div>
    </FormSheet>
  )
}

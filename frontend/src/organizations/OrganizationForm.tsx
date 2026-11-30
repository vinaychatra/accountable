import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { errorProps, Field, FormSheet, showSaveError } from '@/components/FormSheet'
import { Input, Textarea } from '@/components/ui/input'
import { type Organization, type OrganizationInput, useOrganizations, useSaveOrganization } from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200, 'Keep the name to 200 characters or fewer.'),
  website: z.string().trim().max(500, 'Keep this to 500 characters or fewer.'),
  industry: z.string().trim().max(200, 'Keep this to 200 characters or fewer.'),
  notes: z.string().trim().max(10000, 'Keep this to 10,000 characters or fewer.'),
})

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organization?: Organization
}

export function OrganizationForm({ open, onOpenChange, organization }: Props) {
  const save = useSaveOrganization()
  const { data: organizations = [] } = useOrganizations()
  const industries = [...new Set(organizations.map((o) => o.industry).filter(Boolean))].sort() as string[]
  const form = useForm<OrganizationInput>({ resolver: zodResolver(schema), mode: 'onTouched' })
  const { register, handleSubmit, reset, setError, formState } = form
  const errors = formState.errors

  useEffect(() => {
    if (open) {
      reset({
        name: organization?.name ?? '',
        website: organization?.website ?? '',
        industry: organization?.industry ?? '',
        notes: organization?.notes ?? '',
      })
    }
  }, [open, organization, reset])

  const submit = handleSubmit(async (input) => {
    try {
      await save.mutateAsync({ id: organization?.id, input })
      toast.success('Organization saved')
      onOpenChange(false)
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof OrganizationInput, { message }), 'organization')
    }
  })

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? 'Edit organization' : 'New organization'}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submit}
    >
      <Field label="Name" htmlFor="organization-name" required error={errors.name?.message}>
        <Input {...errorProps('organization-name', errors.name?.message)} {...register('name')} autoFocus />
      </Field>
      <Field label="Industry" htmlFor="organization-industry" error={errors.industry?.message}>
        <Input {...errorProps('organization-industry', errors.industry?.message)} list="industries" {...register('industry')} />
        <datalist id="industries">
          {industries.map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
      </Field>
      <Field label="Website" htmlFor="organization-website" error={errors.website?.message}>
        <Input {...errorProps('organization-website', errors.website?.message)} placeholder="acme.example" {...register('website')} />
      </Field>
      <Field label="Notes" htmlFor="organization-notes" error={errors.notes?.message}>
        <Textarea {...errorProps('organization-notes', errors.notes?.message)} rows={5} {...register('notes')} />
      </Field>
    </FormSheet>
  )
}

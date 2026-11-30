import { Check, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { fieldClass } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useOrganizations } from './api'

type Props = { id: string; value: number | null; onChange: (id: number | null) => void; invalid?: boolean }

/** A searchable organization picker. The industry tells apart organizations with the same name. */
export function OrganizationPicker({ id, value, onChange, invalid }: Props) {
  const [open, setOpen] = useState(false)
  const optionsId = `${id}-options`
  const { data: organizations = [] } = useOrganizations()
  const selected = organizations.find((organization) => organization.id === value)

  const choose = (next: number | null) => {
    onChange(next)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? optionsId : undefined}
          aria-invalid={invalid || undefined}
          className={cn(fieldClass, 'flex h-9 items-center justify-between gap-2 text-left')}
        >
          <span className={cn('truncate', !selected && 'text-muted')}>{selected?.name ?? 'No organization'}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent id={optionsId}>
        <Command>
          <CommandInput placeholder="Search organizations" />
          <CommandList>
            <CommandEmpty>No organizations match.</CommandEmpty>
            <CommandItem value="No organization" onSelect={() => choose(null)}>
              <span className="text-muted">No organization</span>
              {value === null && <Check className="ml-auto size-4" aria-hidden />}
            </CommandItem>
            {organizations.map((organization) => (
              <CommandItem
                key={organization.id}
                value={`${organization.name} ${organization.industry ?? ''} ${organization.id}`}
                onSelect={() => choose(organization.id)}
              >
                <span className="truncate">{organization.name}</span>
                {organization.industry && <span className="text-[12px] text-muted">{organization.industry}</span>}
                {organization.id === value && <Check className="ml-auto size-4" aria-hidden />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

import { Check, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { fieldClass } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { type Contact, useContacts } from './api'

type Props = {
  id: string
  value: number | null
  onChange: (contact: Contact | null) => void
  /** The deal's organization: its contacts come first. */
  organizationId: number | null
}

/** A searchable main-contact picker. Each contact's organization tells apart people with the same name. */
export function ContactPicker({ id, value, onChange, organizationId }: Props) {
  const [open, setOpen] = useState(false)
  const optionsId = `${id}-options`
  const { data: contacts = [] } = useContacts()
  const selected = contacts.find((contact) => contact.id === value)
  const atOrganization = organizationId === null ? [] : contacts.filter((c) => c.organization?.id === organizationId)
  const others = contacts.filter((contact) => !atOrganization.includes(contact))

  const choose = (contact: Contact | null) => {
    onChange(contact)
    setOpen(false)
  }

  const contactItem = (contact: Contact) => (
    <CommandItem
      key={contact.id}
      value={`${contact.name} ${contact.organization?.name ?? ''} ${contact.id}`}
      onSelect={() => choose(contact)}
    >
      <span className="truncate">{contact.name}</span>
      {contact.organization && <span className="truncate text-[12px] text-muted">{contact.organization.name}</span>}
      {contact.id === value && <Check className="ml-auto size-4 shrink-0" aria-hidden />}
    </CommandItem>
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? optionsId : undefined}
          className={cn(fieldClass, 'flex h-9 items-center justify-between gap-2 text-left')}
        >
          <span className={cn('truncate', !selected && 'text-muted')}>{selected?.name ?? 'No main contact'}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent id={optionsId}>
        <Command>
          <CommandInput placeholder="Search contacts" />
          <CommandList>
            <CommandEmpty>No contacts match.</CommandEmpty>
            <CommandItem value="No main contact" onSelect={() => choose(null)}>
              <span className="text-muted">No main contact</span>
              {value === null && <Check className="ml-auto size-4" aria-hidden />}
            </CommandItem>
            {atOrganization.length > 0 ? (
              <>
                <CommandGroup heading="At this organization">{atOrganization.map(contactItem)}</CommandGroup>
                <CommandGroup heading="Other contacts">{others.map(contactItem)}</CommandGroup>
              </>
            ) : (
              others.map(contactItem)
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

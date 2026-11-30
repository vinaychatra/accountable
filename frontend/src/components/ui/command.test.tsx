import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './command'

// jsdom doesn't scroll, and the list scrolls the chosen item into view.
beforeAll(() => {
  Element.prototype.scrollIntoView ??= () => {}
})

function renderPicker() {
  const onSelect = vi.fn()
  render(
    <Command label="Organization">
      <CommandInput placeholder="Search organizations" />
      <CommandList>
        <CommandEmpty>No organization found.</CommandEmpty>
        <CommandGroup heading="Organizations">
          <CommandItem onSelect={onSelect}>Acme Freight</CommandItem>
          <CommandItem onSelect={onSelect}>Brightwave</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>,
  )
  return { onSelect }
}

describe('Command', () => {
  it('narrows the list to what is typed, and chooses an option', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderPicker()
    expect(screen.getAllByRole('option')).toHaveLength(2)

    await user.type(screen.getByPlaceholderText('Search organizations'), 'bright')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Brightwave'])

    await user.click(screen.getByRole('option', { name: 'Brightwave' }))
    expect(onSelect).toHaveBeenCalledWith('Brightwave')
  })

  it('says when nothing matches', async () => {
    const user = userEvent.setup()
    renderPicker()
    await user.type(screen.getByPlaceholderText('Search organizations'), 'zzz')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(screen.getByText('No organization found.')).toBeInTheDocument()
  })
})

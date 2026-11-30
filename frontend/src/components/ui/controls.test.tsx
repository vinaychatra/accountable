import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './checkbox'
import { Input, Select } from './input'
import { Textarea } from './textarea'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'

describe('form controls', () => {
  it('ticks and unticks a checkbox', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    render(<Checkbox aria-label="Done" onCheckedChange={onCheckedChange} />)
    const box = screen.getByRole('checkbox', { name: 'Done' })
    await user.click(box)
    expect(box).toBeChecked()
    expect(onCheckedChange).toHaveBeenLastCalledWith(true)
    await user.click(box)
    expect(box).not.toBeChecked()
  })

  it('chooses one option of a toggle group', async () => {
    const user = userEvent.setup()
    render(
      <ToggleGroup type="single" defaultValue="all" aria-label="Status">
        <ToggleGroupItem value="all">All</ToggleGroupItem>
        <ToggleGroupItem value="lead">Leads</ToggleGroupItem>
      </ToggleGroup>,
    )
    await user.click(screen.getByRole('radio', { name: 'Leads' }))
    expect(screen.getByRole('radio', { name: 'Leads' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked()
  })

  it('takes typed text and a chosen option', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Input aria-label="Name" />
        <Textarea aria-label="Notes" />
        <Select aria-label="Stage" defaultValue="new">
          <option value="new">New</option>
          <option value="won">Won</option>
        </Select>
      </>,
    )
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Acme')
    await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Call back{Enter}next week')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'won')
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Acme')
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Call back\nnext week')
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('won')
  })
})

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { errorProps, Field, FormSheet, showSaveError, useFillOnOpen } from './FormSheet'
import { Toaster } from './ui/sonner'

type SheetProps = { dirty?: boolean; saving?: boolean; open?: boolean }

function renderSheet({ dirty = false, saving = false, open = true }: SheetProps = {}) {
  const onOpenChange = vi.fn()
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
  render(
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="New deal"
      dirty={dirty}
      saving={saving}
      onSubmit={onSubmit}
    >
      <label htmlFor="name">Name</label>
      <input id="name" />
    </FormSheet>,
  )
  return { onOpenChange, onSubmit }
}

describe('FormSheet', () => {
  it('shows the form under its title, and submits it with Save', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderSheet()
    expect(screen.getByRole('dialog', { name: 'New deal' })).toHaveAccessibleDescription(
      'Fields marked Required must be filled in.',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it.each([
    [
      'Cancel',
      (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    ['Close', (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('closes straight away with %s when nothing was changed', async (_way, close) => {
    const user = userEvent.setup()
    const { onOpenChange } = renderSheet()
    await close(user)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks before discarding changes, and keeps editing when told to', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = renderSheet({ dirty: true })
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(confirm).toHaveAccessibleDescription("What you changed in this form won't be saved.")

    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes after the user chooses to discard their changes', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = renderSheet({ dirty: true })
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('shows Saving and cannot be closed while it saves', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = renderSheet({ dirty: true, saving: true })
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows nothing while closed', () => {
    renderSheet({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Field', () => {
  function NameField({ error, required }: { error?: string; required?: boolean }) {
    return (
      <Field label="Name" htmlFor="name" required={required} error={error}>
        <input {...errorProps('name', error)} />
      </Field>
    )
  }

  it('labels its field, and says when it is required', () => {
    render(<NameField required />)
    const input = screen.getByRole('textbox', { name: /^Name/ })
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(input).not.toBeInvalid()
    expect(input).not.toHaveAccessibleDescription()
  })

  it('shows its error under the field, and ties the two together', () => {
    render(<NameField error="Enter a name." />)
    expect(screen.queryByText('Required')).not.toBeInTheDocument()
    const input = screen.getByRole('textbox', { name: 'Name' })
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Enter a name.')
  })
})

describe('useFillOnOpen', () => {
  /** A form in a panel whose starting value comes from the page behind it. */
  function Form({ open, starting }: { open: boolean; starting: string }) {
    const [name, setName] = useState('')
    useFillOnOpen(open, () => setName(starting))
    return <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
  }

  it('fills the form in when its panel opens, and keeps what is typed after that', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Form open={false} starting="Acme" />)
    const input = screen.getByRole('textbox', { name: 'Name' })
    expect(input).toHaveValue('')

    rerender(<Form open starting="Acme" />)
    expect(input).toHaveValue('Acme')

    await user.clear(input)
    await user.type(input, 'Brightwave')
    rerender(<Form open starting="Acme Freight" />)
    expect(input).toHaveValue('Brightwave')

    rerender(<Form open={false} starting="Acme Freight" />)
    rerender(<Form open starting="Acme Freight" />)
    expect(input).toHaveValue('Acme Freight')
  })
})

describe('showSaveError', () => {
  it("puts the backend's field errors under their fields", () => {
    const setFieldError = vi.fn()
    showSaveError(new ApiError(422, 'Check the form.', { name: 'That name is taken.' }), setFieldError, 'deal')
    expect(setFieldError).toHaveBeenCalledWith('name', 'That name is taken.')
  })

  it.each([
    ['an error without fields', new ApiError(500, 'Server error')],
    ['an unexpected error', new Error('Something broke')],
  ])('says the save failed for %s', async (_kind, error) => {
    render(<Toaster />)
    const setFieldError = vi.fn()
    showSaveError(error, setFieldError, 'deal')
    expect(await screen.findByText("Couldn't save the deal. Try again.")).toBeInTheDocument()
    expect(setFieldError).not.toHaveBeenCalled()
  })
})

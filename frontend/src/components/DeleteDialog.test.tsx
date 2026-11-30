import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeFetch, jsonResponse, renderWithApp } from '@/test/render'
import { DeleteDialog, type DeleteTarget, deleteSentence } from './DeleteDialog'
import { Toaster } from './ui/sonner'

const org = { kind: 'organization' as const, id: 1, name: 'Acme Freight' }
const contact = { kind: 'contact' as const, id: 1, name: 'Jo Smith' }
const deal = { kind: 'deal' as const, id: 1, name: 'Website rebuild' }

describe('deleteSentence', () => {
  it('says what happens to an organization’s contacts and deals', () => {
    expect(deleteSentence(org, { contacts: 3, deals: 2 })).toBe(
      'Its 3 contacts and 2 deals will stay, with no organization.',
    )
    expect(deleteSentence(org, { contacts: 1, deals: 0 })).toBe('Its 1 contact will stay, with no organization.')
    expect(deleteSentence(org, { contacts: 0, deals: 1 })).toBe('Its 1 deal will stay, with no organization.')
    expect(deleteSentence(org, { contacts: 0, deals: 0 })).toBe('Nothing else is linked to it.')
  })

  it('says what happens to a contact’s activities and deals', () => {
    expect(deleteSentence(contact, { activities: 4, deals: 2 })).toBe(
      "Their 4 activities will be deleted. The 2 deals they're the main contact on will stay, with no main contact.",
    )
    expect(deleteSentence(contact, { activities: 1, deals: 0 })).toBe('Their 1 activity will be deleted.')
    expect(deleteSentence(contact, { activities: 0, deals: 0 })).toBe('Nothing else is linked to it.')
  })

  it('says what happens to a deal’s timeline, and to an activity', () => {
    expect(deleteSentence(deal, { activities: 6 })).toBe('Its 6 timeline entries will be deleted.')
    expect(deleteSentence(deal, { activities: 1 })).toBe('Its 1 timeline entry will be deleted.')
    expect(deleteSentence(deal, { activities: 0 })).toBe('Nothing else is linked to it.')
    expect(deleteSentence({ kind: 'activity', id: 1, name: '', activityType: 'call' }, {})).toBe(
      'This call will be deleted.',
    )
  })
})

afterEach(() => vi.unstubAllGlobals())

function renderDialog(
  target: DeleteTarget | null,
  onConfirm: (target: DeleteTarget) => Promise<void> = vi.fn(async () => {}),
) {
  const onOpenChange = vi.fn()
  renderWithApp(
    <>
      <DeleteDialog target={target} onOpenChange={onOpenChange} onConfirm={onConfirm} />
      <Toaster />
    </>,
  )
  return { onOpenChange, onConfirm }
}

describe('DeleteDialog', () => {
  it('names the record, ends with "This can\'t be undone." and focuses Cancel first', async () => {
    renderWithApp(
      <DeleteDialog
        target={{ kind: 'activity', id: 3, name: '', activityType: 'call' }}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(await screen.findByRole('alertdialog', { name: 'Delete this call?' })).toBeInTheDocument()
    expect(screen.getByText("This call will be deleted. This can't be undone.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('checks with the backend what is linked before it lets the record be deleted', async () => {
    let answer: (response: Response) => void = () => {}
    const { fetchMock, calls } = fakeFetch({
      '/organizations/1/delete-impact': () => new Promise<Response>((resolve) => (answer = resolve)),
    })
    vi.stubGlobal('fetch', fetchMock)
    renderDialog(org)

    expect(await screen.findByText('Checking what is linked to it.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(calls).toEqual([{ method: 'GET', path: '/organizations/1/delete-impact', body: undefined }])

    answer(jsonResponse({ contacts: 2, deals: 1 }))
    expect(
      await screen.findByText("Its 2 contacts and 1 deal will stay, with no organization. This can't be undone."),
    ).toBeInTheDocument()
    expect(screen.getByRole('alertdialog', { name: 'Delete Acme Freight?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })

  it('deletes the record and closes when Delete is chosen', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', fakeFetch({ '/deals/1/delete-impact': { activities: 0 } }).fetchMock)
    let finish = () => {}
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { onOpenChange } = renderDialog(deal, onConfirm)

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledWith(deal)
    expect(screen.getByRole('button', { name: 'Deleting' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()

    finish()
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('stays open and says so when the delete fails', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', fakeFetch({ '/contacts/1/delete-impact': { activities: 0, deals: 0 } }).fetchMock)
    const { onOpenChange } = renderDialog(contact, () => Promise.reject(new Error('Server error')))

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Couldn't delete the contact. Try again.")).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })

  it('closes with Cancel', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = renderDialog({ kind: 'activity', id: 3, name: '', activityType: 'note' })
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('shows nothing without a record to delete', () => {
    renderDialog(null)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})

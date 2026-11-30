import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithApp } from '@/test/render'
import { DeleteDialog, deleteSentence } from './DeleteDialog'

const org = { kind: 'organization' as const, id: 1, name: 'Acme Freight' }
const contact = { kind: 'contact' as const, id: 1, name: 'Jo Smith' }
const deal = { kind: 'deal' as const, id: 1, name: 'Website rebuild' }

describe('deleteSentence', () => {
  it('says what happens to an organization’s contacts and deals', () => {
    expect(deleteSentence(org, { contacts: 3, deals: 2 })).toBe('Its 3 contacts and 2 deals will stay, with no organization.')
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
    expect(deleteSentence({ kind: 'activity', id: 1, name: '', activityType: 'call' }, {})).toBe('This call will be deleted.')
  })
})

describe('DeleteDialog', () => {
  it('names the record, ends with "This can\'t be undone." and focuses Cancel first', async () => {
    renderWithApp(
      <DeleteDialog target={{ kind: 'activity', id: 3, name: '', activityType: 'call' }} onOpenChange={vi.fn()} onConfirm={vi.fn()} />,
    )
    expect(await screen.findByRole('alertdialog', { name: 'Delete this call?' })).toBeInTheDocument()
    expect(screen.getByText("This call will be deleted. This can't be undone.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })
})

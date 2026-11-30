import { describe, expect, it } from 'vitest'
import { recordPath } from './api'

describe('recordPath', () => {
  it('links an activity to the page of the contact or deal it was logged on', () => {
    expect(recordPath({ kind: 'contact', id: 4, name: 'Dana Whitfield' })).toBe('/contacts/4')
    expect(recordPath({ kind: 'deal', id: 9, name: 'Website rebuild' })).toBe('/deals/9')
  })
})

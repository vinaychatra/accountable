import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './button'

describe('Button', () => {
  it('does not submit the form it sits in unless it is a Save button', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Button variant="secondary">Cancel</Button>
        <Button type="submit">Save</Button>
      </form>,
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('can look like a button while being a link', () => {
    render(
      <Button asChild variant="quiet" size="sm">
        <a href="/deals">All deals</a>
      </Button>,
    )
    expect(screen.getByRole('link', { name: 'All deals' })).toHaveAttribute('href', '/deals')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

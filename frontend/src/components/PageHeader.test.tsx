import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageHeader } from './PageHeader'

describe('PageHeader', () => {
  it('shows the page title, its subtitle and its main action, and names the tab', () => {
    render(
      <PageHeader title="Deals" subtitle="12 open deals">
        <button>New deal</button>
      </PageHeader>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
    expect(screen.getByText('12 open deals')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New deal' })).toBeInTheDocument()
    expect(document.title).toBe('Deals · Accountable')
  })

  it('shows just the title when there is nothing else', () => {
    render(<PageHeader title="Pipeline" />)
    expect(screen.getByRole('banner')).toHaveTextContent(/^Pipeline$/)
  })
})

import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithApp } from '@/test/render'
import { NotFound } from './NotFound'

describe('NotFound', () => {
  it('says the page does not exist, and links to the dashboard', () => {
    renderWithApp(<NotFound />)
    expect(screen.getByRole('heading', { name: "This page doesn't exist." })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    expect(document.title).toBe('Not found · Accountable')
  })

  it('can say a record is gone, and link to its table', () => {
    renderWithApp(<NotFound message="This deal doesn't exist." to="/deals" linkLabel="Go to Deals" />)
    expect(screen.getByRole('heading', { name: "This deal doesn't exist." })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Deals' })).toHaveAttribute('href', '/deals')
  })
})

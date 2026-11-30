import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { renderWithApp } from '@/test/render'
import { useDeleteAndLeave } from './useDeleteAndLeave'

/** A record page with a Delete button, and the table it leaves for. */
function renderDealPage(remove: () => Promise<unknown>) {
  function DealPage() {
    const { gone, deleteAndLeave } = useDeleteAndLeave(remove, 'Deal deleted', '/deals')
    const [failed, setFailed] = useState(false)
    return (
      <>
        <h1>{gone ? 'Deleting the deal' : 'Website rebuild'}</h1>
        {failed && <p>The delete failed</p>}
        <button onClick={() => deleteAndLeave().catch(() => setFailed(true))}>Delete</button>
      </>
    )
  }
  renderWithApp(
    <>
      <Routes>
        <Route path="/deals/:id" element={<DealPage />} />
        <Route path="/deals" element={<h1>All deals</h1>} />
      </Routes>
      <Toaster />
    </>,
    undefined,
    { path: '/deals/1' },
  )
}

describe('useDeleteAndLeave', () => {
  it('stops showing the record while it deletes, then says so and goes to the table', async () => {
    const user = userEvent.setup()
    let finish = () => {}
    const remove = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    renderDealPage(remove)

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).toHaveBeenCalledOnce()
    expect(screen.getByRole('heading', { name: 'Deleting the deal' })).toBeInTheDocument()

    finish()
    expect(await screen.findByRole('heading', { name: 'All deals' })).toBeInTheDocument()
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
  })

  it('stays on the record and passes the failure on when the delete fails', async () => {
    const user = userEvent.setup()
    renderDealPage(() => Promise.reject(new Error('Server error')))

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('The delete failed')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Website rebuild' })).toBeInTheDocument()
  })
})

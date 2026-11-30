import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

/**
 * Deletes the record a page shows, then leaves for its table. Pass `gone` to the page's query:
 * it stops loading the record during the delete, so the page doesn't flash Not found first.
 */
export function useDeleteAndLeave(remove: () => Promise<unknown>, deletedMessage: string, tablePath: string) {
  const navigate = useNavigate()
  const [gone, setGone] = useState(false)

  const deleteAndLeave = async () => {
    setGone(true)
    try {
      await remove()
    } catch (failure) {
      setGone(false)
      throw failure
    }
    toast.success(deletedMessage)
    navigate(tablePath)
  }

  return { gone, deleteAndLeave }
}

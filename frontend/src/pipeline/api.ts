import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, ApiError, queryClient } from '@/lib/api'
import type { StageKey } from '@/lib/stages'
import type { Board } from './board'

export function usePipeline() {
  return useQuery({ queryKey: ['pipeline'], queryFn: () => api<Board>('/pipeline') })
}

type Move = {
  dealId: number
  stage: StageKey
  before_id: number | null
  after_id: number | null
  /** The board as it looks after the move, shown at once while the move is saved. */
  next: Board
}

/** Moves a card. The board changes at once; if saving fails, the card goes back. */
export function useMoveDeal() {
  return useMutation({
    mutationFn: ({ dealId, stage, before_id, after_id }: Move) =>
      api<Board>(`/deals/${dealId}/move`, { method: 'POST', body: { stage, before_id, after_id } }),
    onMutate: async ({ next }) => {
      await queryClient.cancelQueries({ queryKey: ['pipeline'] })
      const previous = queryClient.getQueryData<Board>(['pipeline'])
      queryClient.setQueryData(['pipeline'], next)
      return { previous }
    },
    onError: (error, _move, context) => {
      if (context?.previous) queryClient.setQueryData(['pipeline'], context.previous)
      if (error instanceof ApiError && error.status === 409) {
        toast.error(error.message)
        queryClient.invalidateQueries({ queryKey: ['pipeline'] })
      } else {
        toast.error("Couldn't move the deal. Try again.")
      }
    },
    onSuccess: (board) => queryClient.setQueryData(['pipeline'], board),
  })
}

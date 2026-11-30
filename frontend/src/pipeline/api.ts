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

// Cards can be dropped faster than moves are saved. Each answer is the whole board as the backend
// saw it then, so while another move is still saving, an answer would put that card back. Only the
// last move to finish replaces the board. If a move fails while another is saving, there's no
// board to go back to that's right, so the board is reloaded once every move has finished.
let movesSaving = 0
let reloadWhenDone = false

/** Moves a card. The board changes at once; if saving fails, the card goes back. */
export function useMoveDeal() {
  return useMutation({
    mutationFn: ({ dealId, stage, before_id, after_id }: Move) =>
      api<Board>(`/deals/${dealId}/move`, { method: 'POST', body: { stage, before_id, after_id } }),
    meta: { answersWithBoard: true },
    onMutate: async ({ next }) => {
      movesSaving += 1
      await queryClient.cancelQueries({ queryKey: ['pipeline'] })
      const previous = queryClient.getQueryData<Board>(['pipeline'])
      queryClient.setQueryData(['pipeline'], next)
      return { previous }
    },
    onError: (error, _move, context) => {
      const conflict = error instanceof ApiError && error.status === 409
      if (movesSaving === 1 && !reloadWhenDone && context?.previous) {
        queryClient.setQueryData(['pipeline'], context.previous)
      } else {
        reloadWhenDone = true
      }
      // The board changed elsewhere, so it's reloaded as well.
      if (conflict) reloadWhenDone = true
      toast.error(conflict ? error.message : "Couldn't move the deal. Try again.")
    },
    onSuccess: (board) => {
      if (movesSaving === 1 && !reloadWhenDone) queryClient.setQueryData(['pipeline'], board)
    },
    onSettled: () => {
      movesSaving -= 1
      if (movesSaving === 0 && reloadWhenDone) {
        reloadWhenDone = false
        queryClient.invalidateQueries({ queryKey: ['pipeline'] })
      }
    },
  })
}

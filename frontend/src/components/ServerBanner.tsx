import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleExclamationPoint } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { api, useServerDown } from '@/lib/api'

/** Shows while the backend can't be reached, and goes by itself when it's back. */
export function ServerBanner() {
  const down = useServerDown()

  useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ ok: boolean }>('/health'),
    refetchInterval: down ? 3000 : 15000,
    retry: false,
  })
  useRefetchAllWhenBack(down)

  if (!down) return null
  return (
    <div
      role="alert"
      className="flex items-center justify-center gap-2 bg-raspberry-tint px-8 py-2.5 font-medium text-raspberry-text"
    >
      <CircleExclamationPoint className="size-4" aria-hidden />
      Accountable's server isn't responding. Check the window where you ran npm run dev.
    </div>
  )
}

/** Pages that failed to load while the server was down load again once it answers. */
function useRefetchAllWhenBack(down: boolean) {
  const queryClient = useQueryClient()
  const wasDown = useRef(false)
  useEffect(() => {
    if (down) {
      wasDown.current = true
    } else if (wasDown.current) {
      wasDown.current = false
      queryClient.invalidateQueries()
    }
  }, [down, queryClient])
}

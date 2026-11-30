import { type ClassValue, clsx } from 'clsx'
import { useEffect } from 'react'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Sets the browser tab's title, as in "Deals · Accountable". */
export function useTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : 'Accountable'
  }, [title])
}

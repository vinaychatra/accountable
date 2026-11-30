import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A light grey shape standing in for content while it loads. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('animate-pulse rounded-control bg-line', className)} aria-hidden {...props} />
}

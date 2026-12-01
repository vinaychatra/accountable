import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A faint shape standing in for content while it loads. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('animate-pulse rounded-control bg-skeleton', className)} aria-hidden {...props} />
}

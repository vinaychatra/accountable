import { Skeleton } from './ui/skeleton'

/** The outline of a table while its rows load. */
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="panel space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-72" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-6" />
      ))}
    </div>
  )
}

/** The outline of a record page or a panel while it loads. */
export function PanelSkeleton({ height = 'h-40' }: { height?: string }) {
  return (
    <div className="panel space-y-3" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-1/3" />
      <Skeleton className={height} />
    </div>
  )
}

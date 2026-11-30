import type { ReactNode } from 'react'
import { useTitle } from '@/lib/utils'

/** The page title, and on the right the page's own main action. Also sets the tab's title. */
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
}) {
  useTitle(title)
  return (
    <header className="mb-6 flex items-end gap-6">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children && <div className="ml-auto flex items-center gap-3">{children}</div>}
    </header>
  )
}

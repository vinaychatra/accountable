import { Plus } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { Mark } from './Mark'
import { ThemeToggle } from './ThemeToggle'
import { Button } from './ui/button'

// The sections, in the intent's order. More sections become more tabs, then menus.
const SECTIONS = [
  { to: '/', label: 'Dashboard' },
  { to: '/organizations', label: 'Organizations' },
  { to: '/contacts', label: 'Contacts' },
  { to: '/deals', label: 'Deals' },
  { to: '/pipeline', label: 'Pipeline' },
]

export function TopBar({ onNewDeal }: { onNewDeal: () => void }) {
  return (
    <header className="relative z-10 flex h-16 shrink-0 items-center gap-9 bg-panel px-8 shadow-bar">
      <Link
        to="/"
        className="flex items-center gap-2.5 text-[18px] font-semibold tracking-[-0.01em] text-ink hover:no-underline"
      >
        <Mark />
        Accountable
      </Link>
      <nav aria-label="Main" className="flex gap-1">
        {SECTIONS.map((section) => (
          <NavLink
            key={section.to}
            to={section.to}
            end={section.to === '/'}
            className={({ isActive }) =>
              cn(
                'rounded-full px-3.5 py-2 text-[14.5px] font-medium text-muted hover:bg-page hover:text-ink hover:no-underline',
                isActive && 'bg-sea font-semibold text-on-fill hover:bg-sea',
              )
            }
          >
            {section.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <Button onClick={onNewDeal}>
          <Plus className="size-4" aria-hidden />
          New deal
        </Button>
        <ThemeToggle />
      </div>
    </header>
  )
}

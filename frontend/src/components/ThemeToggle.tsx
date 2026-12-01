import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { Button } from './ui/button'
import { Tooltip } from './ui/tooltip'

/** The quiet icon button at the end of the top bar: a moon in light mode, a sun in dark mode. */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'
  const Icon = isDark ? Sun : Moon

  return (
    <Tooltip label={label}>
      <Button variant="quiet" size="icon" aria-label={label} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
        <Icon className="size-[18px]" aria-hidden />
      </Button>
    </Tooltip>
  )
}

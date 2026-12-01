// Light or dark mode. The choice is kept in the browser, not the database. index.html reads the
// same key before the page draws, so a page opens straight in the saved mode.
import { useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'accountable-theme'

/** The saved mode. Anything but "dark", or storage the browser won't let us read, means light. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Shows the page in a mode and saves it for next time. */
export function applyTheme(theme: Theme) {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The mode still changes; it just isn't remembered.
  }
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState(readTheme)
  const chooseTheme = (next: Theme) => {
    applyTheme(next)
    setTheme(next)
  }
  return [theme, chooseTheme]
}

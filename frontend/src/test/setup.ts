import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach } from 'vitest'

// Sonner keeps its toasts between tests and shows them again to the next Toaster, so each test starts with none.
afterEach(() => {
  cleanup()
  toast.dismiss()
})

// jsdom has no ResizeObserver, and Radix's checkbox measures itself with one inside a form.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

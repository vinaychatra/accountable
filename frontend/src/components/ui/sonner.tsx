import { Toaster as Sonner } from 'sonner'

/** Short messages, such as "Deal saved", at the bottom of the screen. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      toastOptions={{
        classNames: {
          toast: '!rounded-card !bg-notice !text-notice-text !border-0 !shadow-lift !font-sans !text-[14px]',
          error: '!bg-danger !text-white',
        },
      }}
    />
  )
}

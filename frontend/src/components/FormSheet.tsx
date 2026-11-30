import { X } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from './ui/alert-dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './ui/sheet'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Whether anything was changed, so closing asks "Discard your changes?" first. */
  dirty: boolean
  saving: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  /** The id of the field to focus when the panel opens. Without one, the panel's first control is focused. */
  focusOnOpen?: string
  children: ReactNode
}

/** The side panel every form sits in, with Save and Cancel at the bottom. */
export function FormSheet({ open, onOpenChange, title, dirty, saving, onSubmit, focusOnOpen, children }: Props) {
  const [confirming, setConfirming] = useState(false)

  const requestClose = () => {
    if (saving) return
    if (dirty) setConfirming(true)
    else onOpenChange(false)
  }

  const focusField = (event: Event) => {
    const field = focusOnOpen ? document.getElementById(focusOnOpen) : null
    if (!field) return
    event.preventDefault()
    field.focus()
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent onOpenAutoFocus={focusField}>
          <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between px-7 pt-6 pb-4">
              <SheetTitle className="text-[20px] font-semibold tracking-[-0.01em]">{title}</SheetTitle>
              <Button variant="quiet" size="icon" aria-label="Close" onClick={requestClose}>
                <X className="size-4.5" aria-hidden />
              </Button>
            </div>
            <SheetDescription className="sr-only">Fields marked Required must be filled in.</SheetDescription>
            <div className="flex-1 space-y-2 overflow-y-auto px-7 pt-1 pb-6">{children}</div>
            <div className="flex justify-end gap-3 px-7 py-4 shadow-[0_-1px_0_var(--color-line)]">
              <Button variant="secondary" onClick={requestClose} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving' : 'Save'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
      <DiscardDialog
        open={confirming}
        onOpenChange={setConfirming}
        onDiscard={() => {
          setConfirming(false)
          onOpenChange(false)
        }}
      />
    </>
  )
}

function DiscardDialog({
  open,
  onOpenChange,
  onDiscard,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDiscard: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle className="text-[18px] font-semibold">Discard your changes?</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-muted">
          What you changed in this form won't be saved.
        </AlertDialogDescription>
        <div className="mt-6 flex justify-end gap-3">
          <AlertDialogCancel asChild>
            <Button variant="secondary">Keep editing</Button>
          </AlertDialogCancel>
          <Button variant="destructive" onClick={onDiscard}>
            Discard
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Fills a form in when its panel opens, and only then. Pages pass their starting values as new
 * objects on every render, so filling in on every change would wipe what the user has typed
 * whenever the page behind the panel redraws.
 */
export function useFillOnOpen(open: boolean, fill: () => void) {
  const latest = useRef(fill)
  useEffect(() => {
    latest.current = fill
  })
  useEffect(() => {
    if (open) latest.current()
  }, [open])
}

/** A label above a field, "Required" where it is, and the error under it. */
export function Field({
  label,
  htmlFor,
  required,
  error,
  className,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline gap-2 text-[13px] font-semibold">
        {label}
        {required && <span className="text-[12px] font-normal text-muted">Required</span>}
      </label>
      {children}
      {/* A line is kept for the error, so showing one never moves the fields below mid-click. */}
      <p id={`${htmlFor}-error`} className="mt-1 min-h-[18px] text-[12.5px] leading-[18px] text-raspberry-text">
        {error}
      </p>
    </div>
  )
}

/** The props that tie a field to its error message for screen readers. */
export function errorProps(id: string, error?: string) {
  return { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined }
}

/** Shows the backend's field errors under their fields, or a message if the save failed otherwise. */
export function showSaveError(error: unknown, setFieldError: (field: string, message: string) => void, what: string) {
  if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
    for (const [field, message] of Object.entries(error.fields)) setFieldError(field, message)
    return
  }
  toast.error(`Couldn't save the ${what}. Try again.`)
}

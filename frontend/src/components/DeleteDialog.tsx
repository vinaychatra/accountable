import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { plural } from '@/lib/format'
import { Button } from './ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from './ui/alert-dialog'

export type DeleteTarget =
  | { kind: 'organization' | 'contact' | 'deal'; id: number; name: string }
  | { kind: 'activity'; id: number; name: string; activityType: string }

type Impact = { contacts?: number; deals?: number; activities?: number }

const NOTHING_LINKED = 'Nothing else is linked to it.'

/** What deleting a record will do to the records linked to it, in plain words. */
export function deleteSentence(target: DeleteTarget, impact: Impact): string {
  switch (target.kind) {
    case 'organization': {
      const parts = [
        impact.contacts ? plural(impact.contacts, 'contact') : null,
        impact.deals ? plural(impact.deals, 'deal') : null,
      ].filter(Boolean)
      return parts.length ? `Its ${parts.join(' and ')} will stay, with no organization.` : NOTHING_LINKED
    }
    case 'contact': {
      const sentences = []
      if (impact.activities)
        sentences.push(`Their ${plural(impact.activities, 'activity', 'activities')} will be deleted.`)
      if (impact.deals)
        sentences.push(
          `The ${plural(impact.deals, 'deal')} they're the main contact on will stay, with no main contact.`,
        )
      return sentences.length ? sentences.join(' ') : NOTHING_LINKED
    }
    case 'deal':
      return impact.activities
        ? `Its ${plural(impact.activities, 'timeline entry', 'timeline entries')} will be deleted.`
        : NOTHING_LINKED
    case 'activity':
      return `This ${target.activityType} will be deleted.`
  }
}

const IMPACT_PATH = { organization: 'organizations', contact: 'contacts', deal: 'deals' } as const

/**
 * The impact sentence for the target, or '' while it loads. Only an activity's is known
 * without asking the backend, since nothing else is linked to one.
 */
function useDeleteSentence(target: DeleteTarget | null): string {
  const linkedRecord = target && target.kind !== 'activity' ? target : null
  const impact = useQuery({
    queryKey: ['delete-impact', target?.kind, target?.id],
    queryFn: () => api<Impact>(`/${IMPACT_PATH[linkedRecord!.kind]}/${linkedRecord!.id}/delete-impact`),
    enabled: linkedRecord !== null,
    gcTime: 0,
    staleTime: 0,
  })
  if (target === null) return ''
  if (target.kind === 'activity') return deleteSentence(target, {})
  return impact.data ? deleteSentence(target, impact.data) : ''
}

function dialogTitle(target: DeleteTarget | null): string {
  return target?.kind === 'activity' ? `Delete this ${target.activityType}?` : `Delete ${target?.name}?`
}

type Props = {
  target: DeleteTarget | null
  onOpenChange: (open: boolean) => void
  /** Deletes the record. The dialog shows a message if it fails. */
  onConfirm: (target: DeleteTarget) => Promise<void>
}

/** "Delete Acme Freight?", with what will happen to the records linked to it. */
export function DeleteDialog({ target, onOpenChange, onConfirm }: Props) {
  const [deleting, setDeleting] = useState(false)
  const sentence = useDeleteSentence(target)

  const confirm = async () => {
    if (!target) return
    setDeleting(true)
    try {
      await onConfirm(target)
      onOpenChange(false)
    } catch {
      toast.error(`Couldn't delete the ${target.kind}. Try again.`)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => !deleting && onOpenChange(open)}>
      <AlertDialogContent>
        <AlertDialogTitle className="text-[18px] font-semibold">{dialogTitle(target)}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 min-h-10 text-muted">
          {sentence ? `${sentence} This can't be undone.` : 'Checking what is linked to it.'}
        </AlertDialogDescription>
        <div className="mt-6 flex justify-end gap-3">
          <AlertDialogCancel asChild>
            <Button variant="secondary" disabled={deleting}>
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button variant="destructive" onClick={confirm} disabled={deleting || !sentence}>
            {deleting ? 'Deleting' : 'Delete'}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

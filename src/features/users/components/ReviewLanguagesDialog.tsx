import { useRef, useState } from 'react'

import { errorMessage, useApi, type AllowedUser } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { ErrorText } from '@/shared/ui/layout'

import { LanguageChoice } from './LanguageChoice'

interface ReviewLanguagesDialogProps {
  /** Another object for the same dialog is the user as someone else left them: the ticks start again from it. */
  readonly user: AllowedUser
  /** Saves the choice; a rejection is shown in the dialog, which stays open. */
  readonly onSave: (codes: readonly string[]) => Promise<void>
  readonly onClose: () => void
}

/** Changes the languages a reviewer covers (Git Issue 61). */
export function ReviewLanguagesDialog({ user, onSave, onClose }: ReviewLanguagesDialogProps) {
  const api = useApi()
  const [codes, setCodes] = useState(user.reviewLanguages)
  const [shown, setShown] = useState(user)
  if (user !== shown) {
    setShown(user)
    setCodes(user.reviewLanguages)
  }
  const [error, setError] = useState<string | null>(null)
  // One save at a time: a second press while one is in flight sends nothing.
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      // A language deleted since the page loaded has no checkbox to untick, and the API would refuse the whole list.
      const known = new Set((await api.languages.list()).map((l) => l.code))
      await onSave(codes.filter((code) => known.has(code)))
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Languages of {user.email}</DialogTitle>
          <DialogDescription>They see only these languages on their review page, from their next request.</DialogDescription>
        </DialogHeader>
        {/* Its list is asked for again with the languages of a changed user, which one deleted meanwhile may have changed. */}
        <LanguageChoice key={user.reviewLanguages.join()} value={codes} onChange={setCodes} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button aria-disabled={busy || undefined} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save languages'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

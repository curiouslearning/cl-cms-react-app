import Stack from '@mui/material/Stack'
import { useState, type FormEvent } from 'react'

import { errorMessage, useApi, type InventoryItem } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'
import { Field } from '@/shared/ui/layout'
import { Textarea } from '@/shared/ui/textarea'
import { useToast } from '@/shared/ui/toast-context'

import { describeItem } from '../model/buildTree'

interface NotesDialogProps {
  /** The item being edited; `null` closes the dialog. */
  readonly item: InventoryItem | null
  readonly onClose: () => void
  readonly onSaved: (itemId: string, versionNotes: string) => void
}

/** Edits or clears an item's version notes (replaces the old `prompt()`, US3 scenario 7). */
export function NotesDialog({ item, onClose, onSaved }: NotesDialogProps) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      {item ? <NotesForm key={item.id} item={item} onClose={onClose} onSaved={onSaved} /> : null}
    </Dialog>
  )
}

function NotesForm({ item, onClose, onSaved }: { readonly item: InventoryItem } & Omit<NotesDialogProps, 'item'>) {
  const api = useApi()
  const toast = useToast()
  const [notes, setNotes] = useState(item.versionNotes)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (notes.trim() === item.versionNotes.trim()) {
      onClose()
      return
    }
    setSaving(true)
    try {
      const saved = await api.content.updateNotes(item.id, notes)
      toast.show(saved ? 'Notes saved' : 'Notes cleared')
      onSaved(item.id, saved)
      onClose()
    } catch (e) {
      toast.show(`Failed: ${errorMessage(e)}`, 'error')
      setSaving(false)
    }
  }

  return (
    <DialogContent>
      <Stack component="form" onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>Version notes</DialogTitle>
          <DialogDescription>{describeItem(item)}</DialogDescription>
        </DialogHeader>
        <Field>
          <Label htmlFor="notes-text">Notes</Label>
          <Textarea id="notes-text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What changed in this version?" />
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            Save notes
          </Button>
        </DialogFooter>
      </Stack>
    </DialogContent>
  )
}

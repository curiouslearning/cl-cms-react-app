import Stack from '@mui/material/Stack'
import { useState, type FormEvent } from 'react'

import { errorMessage, useApi, type GameManifest, type GameManifestPurpose } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { Textarea } from '@/shared/ui/textarea'

import { purposeLabel } from '../model/manifestWords'

/** The purposes "New manifest" offers: a language's own manifest is made with the language (the API refuses one). */
const NEW_PURPOSES: readonly GameManifestPurpose[] = ['study', 'pilot', 'other']

const NAME_MAX = 200
const DESCRIPTION_MAX = 2000

/**
 * Git Issue 116 (US2): "New manifest" for editors: purpose, language (draft and active ones; the API refuses a retired
 * one), name and description. A refusal stays in the dialog with the API's reason.
 */
export function NewManifestDialog({ open, onClose, onCreated }: { readonly open: boolean; readonly onClose: () => void; readonly onCreated: (manifest: GameManifest) => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open ? <NewManifestForm onClose={onClose} onCreated={onCreated} /> : null}
    </Dialog>
  )
}

function NewManifestForm({ onClose, onCreated }: { readonly onClose: () => void; readonly onCreated: (manifest: GameManifest) => void }) {
  const api = useApi()
  const languages = useAsync(() => api.languages.list({ status: ['draft', 'active'] }), [api])
  const [purpose, setPurpose] = useState<GameManifestPurpose>('study')
  const [language, setLanguage] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const firstLanguage = languages.status === 'ready' ? (languages.data[0]?.code ?? '') : ''
  const langCode = language || firstLanguage

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (name.trim() === '') {
      setError('Give the manifest a name.')
      return
    }
    if (langCode === '') {
      setError('Choose a language.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const made = await api.gameManifests.create({ purpose, langCode, name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}) })
      onCreated(made)
    } catch (e) {
      setError(`Couldn't create the manifest: ${errorMessage(e)}`)
      setSaving(false)
    }
  }

  return (
    <DialogContent>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>New manifest</DialogTitle>
          <DialogDescription>A study, pilot or other manifest of one language starts with no games. Each language already has its language manifest.</DialogDescription>
        </DialogHeader>
        <Field>
          <Label htmlFor="new-manifest-purpose">Purpose</Label>
          <NativeSelect id="new-manifest-purpose" value={purpose} onChange={(e) => setPurpose(NEW_PURPOSES.find((p) => p === e.target.value) ?? 'study')}>
            {NEW_PURPOSES.map((p) => (
              <option key={p} value={p}>
                {purposeLabel(p).label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor="new-manifest-language">Language</Label>
          {languages.status === 'error' ? (
            <ErrorText>{`Couldn't load the languages: ${errorMessage(languages.error)}`}</ErrorText>
          ) : (
            <NativeSelect id="new-manifest-language" value={langCode} disabled={languages.status === 'loading'} onChange={(e) => setLanguage(e.target.value)}>
              {languages.status === 'ready'
                ? languages.data.map((l) => (
                    <option key={l.code} value={l.code}>{`${l.displayName} (${l.code})`}</option>
                  ))
                : null}
            </NativeSelect>
          )}
        </Field>
        <Field>
          <Label htmlFor="new-manifest-name">Name</Label>
          <Input id="new-manifest-name" value={name} maxLength={NAME_MAX} required onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field>
          <Label htmlFor="new-manifest-description">Description (optional)</Label>
          <Textarea id="new-manifest-description" value={description} maxLength={DESCRIPTION_MAX} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            Create manifest
          </Button>
        </DialogFooter>
      </Stack>
    </DialogContent>
  )
}

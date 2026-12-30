import Stack from '@mui/material/Stack'
import { useState, type FormEvent } from 'react'

import { errorMessage, useApi, type GameManifest, type GameManifestChange, type GameManifestEntry, type GameManifestPurpose } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { purposeLabel } from '@/shared/lib/manifestLabels'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { Textarea } from '@/shared/ui/textarea'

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

/**
 * Git Issue 116 (US2): "Edit name and description" for editors. Nothing changed closes the dialog without a request; the
 * save itself runs through the page's write (shown version, conflicts), which closes the dialog when it is done; a
 * refusal keeps what was typed and shows the reason here.
 */
export function DetailsDialog({
  manifest,
  open,
  onClose,
  onSave,
}: {
  readonly manifest: GameManifest
  readonly open: boolean
  readonly onClose: () => void
  readonly onSave: (change: GameManifestChange) => Promise<string | null>
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open ? <DetailsForm manifest={manifest} onClose={onClose} onSave={onSave} /> : null}
    </Dialog>
  )
}

function DetailsForm({
  manifest,
  onClose,
  onSave,
}: {
  readonly manifest: GameManifest
  readonly onClose: () => void
  readonly onSave: (change: GameManifestChange) => Promise<string | null>
}) {
  const [name, setName] = useState(manifest.name)
  const [description, setDescription] = useState(manifest.description)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Give the manifest a name.')
      return
    }
    if (trimmed === manifest.name && description === manifest.description) {
      onClose()
      return
    }
    setSaving(true)
    setError(null)
    const refused = await onSave({ name: trimmed, description })
    if (refused !== null) {
      setError(refused)
      setSaving(false)
    }
  }

  return (
    <DialogContent>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>Name and description</DialogTitle>
          <DialogDescription>{`Of ${manifest.name}. Saving raises its version by one.`}</DialogDescription>
        </DialogHeader>
        <Field>
          <Label htmlFor="manifest-name">Name</Label>
          <Input id="manifest-name" value={name} maxLength={NAME_MAX} required onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field>
          <Label htmlFor="manifest-description">Description (optional)</Label>
          <Textarea id="manifest-description" value={description} maxLength={DESCRIPTION_MAX} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            Save
          </Button>
        </DialogFooter>
      </Stack>
    </DialogContent>
  )
}

/**
 * Git Issue 116 (US3): a game's title in this manifest, for editors. Empty brings back the default title (the API
 * trims it); nothing changed closes the dialog without a request.
 */
export function GameTitleDialog({
  entry,
  onClose,
  onSave,
}: {
  /** The game being retitled; null closes the dialog. */
  readonly entry: GameManifestEntry | null
  readonly onClose: () => void
  readonly onSave: (entry: GameManifestEntry, title: string | null) => Promise<string | null>
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={(next) => !next && onClose()}>
      {entry ? <GameTitleForm key={entry.appKey} entry={entry} onClose={onClose} onSave={onSave} /> : null}
    </Dialog>
  )
}

function GameTitleForm({
  entry,
  onClose,
  onSave,
}: {
  readonly entry: GameManifestEntry
  readonly onClose: () => void
  readonly onSave: (entry: GameManifestEntry, title: string | null) => Promise<string | null>
}) {
  const [title, setTitle] = useState(entry.isDefaultTitle ? '' : entry.title)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const next = title.trim() === '' ? null : title.trim()
    if (next === (entry.isDefaultTitle ? null : entry.title)) {
      onClose()
      return
    }
    setSaving(true)
    setError(null)
    const refused = await onSave(entry, next)
    if (refused !== null) {
      setError(refused)
      setSaving(false)
    }
  }

  return (
    <DialogContent>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>{`Title of ${entry.title}`}</DialogTitle>
          <DialogDescription>{`The title this manifest gives the game. Leave it empty to use the default title, "${entry.defaultTitle}".`}</DialogDescription>
        </DialogHeader>
        <Field>
          <Label htmlFor="game-title">Title</Label>
          <Input id="game-title" value={title} maxLength={NAME_MAX} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            Save
          </Button>
        </DialogFooter>
      </Stack>
    </DialogContent>
  )
}

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState, type FormEvent, type ReactNode } from 'react'

import { ApiError, errorMessage, useApi, type Group, type GroupChange } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf } from '@/shared/hooks/useLanguageNames'
import { purposeLabel, stateLabel } from '@/shared/lib/manifestLabels'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { Textarea } from '@/shared/ui/textarea'

import { codeProblem } from '../model/groupCode'
import { givableManifests } from '../model/groupWords'

const NAME_MAX = 200
const DESCRIPTION_MAX = 2000
const CLOSED = 'Someone else closed this group, so it takes no changes. Reopen it first.'

/** The name and description fields. The CMS holds nobody's personal details (R-43), and these are free text. */
function NameFields({
  prefix,
  name,
  description,
  onName,
  onDescription,
}: {
  readonly prefix: string
  readonly name: string
  readonly description: string
  readonly onName: (name: string) => void
  readonly onDescription: (description: string) => void
}) {
  return (
    <>
      <Field>
        <Label htmlFor={`${prefix}-name`}>Name</Label>
        <Input id={`${prefix}-name`} value={name} maxLength={NAME_MAX} required aria-describedby={`${prefix}-people`} onChange={(e) => onName(e.target.value)} />
      </Field>
      <Field>
        <Label htmlFor={`${prefix}-description`}>Description (optional)</Label>
        <Textarea
          id={`${prefix}-description`}
          value={description}
          maxLength={DESCRIPTION_MAX}
          aria-describedby={`${prefix}-people`}
          onChange={(e) => onDescription(e.target.value)}
        />
        <Muted id={`${prefix}-people`}>Don&apos;t enter names, phone numbers or device ids of the people in the group.</Muted>
      </Field>
    </>
  )
}

/** A dialog around a form. While it saves nothing closes it, so its answer is always seen. */
function FormDialog({ saving, onClose, children }: { readonly saving: boolean; readonly onClose: () => void; readonly children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent showCloseButton={!saving}>{children}</DialogContent>
    </Dialog>
  )
}

/** Git Issue 65 (US1): "New group" for editors. A refusal stays in the dialog with its reason. */
export function NewGroupDialog({ open, onClose, onCreated }: { readonly open: boolean; readonly onClose: () => void; readonly onCreated: (group: Group) => void }) {
  return open ? <NewGroupForm onClose={onClose} onCreated={onCreated} /> : null
}

function NewGroupForm({ onClose, onCreated }: { readonly onClose: () => void; readonly onCreated: (group: Group) => void }) {
  const api = useApi()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const problem = name.trim() === '' ? 'Give the group a name.' : codeProblem(code)
    if (problem !== null) {
      setError(problem)
      return
    }
    setSaving(true)
    setError(null)
    try {
      onCreated(await api.groups.create({ code, name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}) }))
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'GROUP_CODE_TAKEN'
          ? `Another group, open or closed, has the code "${code}". Choose another one.`
          : `Couldn't create the group: ${errorMessage(e)}`,
      )
      setSaving(false)
    }
  }

  return (
    <FormDialog saving={saving} onClose={onClose}>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>New group</DialogTitle>
          <DialogDescription>A pilot, a study or one arm of a study. It gets the normal content until you give it a manifest.</DialogDescription>
        </DialogHeader>
        <NameFields prefix="new-group" name={name} description={description} onName={setName} onDescription={setDescription} />
        <Field>
          <Label htmlFor="new-group-code">Code</Label>
          <Input id="new-group-code" value={code} required autoCapitalize="none" spellCheck={false} aria-describedby="new-group-code-hint" onChange={(e) => setCode(e.target.value)} />
          <Muted id="new-group-code-hint">
            Lower-case letters, digits and hyphens, such as pilot-north. Phones will hold it, so it can never be changed or used again, even after the group is closed.
          </Muted>
        </Field>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            Create group
          </Button>
        </DialogFooter>
      </Stack>
    </FormDialog>
  )
}

interface EditGroupProps {
  readonly group: Group
  readonly onClose: () => void
  /** Saves through the page's write; answers why it was refused, or null when the dialog is done with. */
  readonly onSave: (change: GroupChange) => Promise<string | null>
}

/** Git Issue 65 (US1): "Edit name and description" for editors. Nothing changed closes it without a request. */
export function EditGroupDialog({ open, ...form }: EditGroupProps & { readonly open: boolean }) {
  return open ? <EditGroupForm {...form} /> : null
}

function EditGroupForm({ group, onClose, onSave }: EditGroupProps) {
  // Null until typed in: a field left alone follows the group when it is loaded again.
  const [typedName, setName] = useState<string | null>(null)
  const [typedDescription, setDescription] = useState<string | null>(null)
  const name = typedName ?? group.name
  const description = typedDescription ?? group.description
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const closed = group.status === 'closed'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || closed) return
    if (name.trim() === '') {
      setError('Give the group a name.')
      return
    }
    const change = { name: name.trim(), description: description.trim() }
    if (change.name === group.name && change.description === group.description) {
      onClose()
      return
    }
    setSaving(true)
    setError(null)
    const refused = await onSave(change)
    if (refused !== null) {
      setError(refused)
      setSaving(false)
    }
  }

  return (
    <FormDialog saving={saving} onClose={onClose}>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>Name and description</DialogTitle>
          <DialogDescription>{`The code ${group.code} stays as it is.`}</DialogDescription>
        </DialogHeader>
        <NameFields prefix="edit-group" name={name} description={description} onName={setName} onDescription={setDescription} />
        {closed || error ? <ErrorText>{closed ? CLOSED : error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} aria-disabled={closed || undefined}>
            Save
          </Button>
        </DialogFooter>
      </Stack>
    </FormDialog>
  )
}

interface GiveManifestProps {
  readonly group: Group
  readonly names: ReadonlyMap<string, string> | null
  readonly onClose: () => void
  /** Gives through the page's write; answers why it was refused, or null when the dialog is done with. */
  readonly onGive: (manifestId: string) => Promise<string | null>
}

/** Git Issue 65 (US1): "Give a manifest" for editors. It says which manifest of the language the choice takes the place of. */
export function GiveManifestDialog({ open, ...form }: GiveManifestProps & { readonly open: boolean }) {
  return open ? <GiveManifestForm {...form} /> : null
}

function GiveManifestForm({ group, names, onClose, onGive }: GiveManifestProps) {
  const api = useApi()
  const result = useAsync(() => api.gameManifests.list(), [api])
  const [chosen, setChosen] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const offered = result.status === 'ready' ? givableManifests(result.data, group) : []
  // Undefined too when the group, loaded again, lists the chosen one already.
  const choice = offered.find((m) => m.id === chosen)
  const replaced = group.manifests.find((m) => m.langCode === choice?.langCode)
  const closed = group.status === 'closed'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || closed) return
    if (!choice) {
      setError('Choose a manifest.')
      return
    }
    setSaving(true)
    setError(null)
    const refused = await onGive(choice.id)
    if (refused !== null) {
      setError(refused)
      setSaving(false)
      // The chosen one may be gone.
      void result.reload()
    }
  }

  return (
    <FormDialog saving={saving} onClose={onClose}>
      <Stack component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>Give a manifest</DialogTitle>
          <DialogDescription>{`${group.name} gets it in the manifest's language. Every other language stays as it is.`}</DialogDescription>
        </DialogHeader>
        {result.status === 'loading' ? (
          <LoadState />
        ) : result.status === 'error' ? (
          <LoadFailure message={`Couldn't load the manifests: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the manifests" />
        ) : offered.length === 0 ? (
          <Muted>
            There is no study, pilot or other manifest left to give. Make one first. <RouterLink to="/manifests">Go to Manifests</RouterLink>
          </Muted>
        ) : (
          <Field>
            <Label htmlFor="give-manifest">Manifest</Label>
            <NativeSelect id="give-manifest" value={choice?.id ?? ''} aria-describedby="give-manifest-note" onChange={(e) => setChosen(e.target.value)}>
              <option value="">Choose a manifest</option>
              {offered.map((m) => (
                <option key={m.id} value={m.id}>
                  {`${languageNameOf(names, m.langCode)} (${m.langCode}): ${m.name} (${purposeLabel(m.purpose).label}, ${stateLabel(m.state).label})`}
                </option>
              ))}
            </NativeSelect>
            <Box id="give-manifest-note" role="status">
              {replaced ? <Muted>{`It takes the place of "${replaced.name}", which the group has for ${languageNameOf(names, replaced.langCode)} now.`}</Muted> : null}
            </Box>
          </Field>
        )}
        {closed || error ? <ErrorText>{closed ? CLOSED : error}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          {offered.length > 0 ? (
            <Button type="submit" disabled={saving} aria-disabled={closed || undefined}>
              Give manifest
            </Button>
          ) : null}
        </DialogFooter>
      </Stack>
    </FormDialog>
  )
}

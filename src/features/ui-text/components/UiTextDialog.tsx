import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { errorMessage, useApi, type Language, type UiText } from '@/shared/api'
import { acceptFor, checkFile } from '@/shared/lib/media'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Code, ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'
import { Textarea } from '@/shared/ui/textarea'
import { useToast } from '@/shared/ui/toast-context'

import { placeholdersOf, SOURCE_LANGUAGE, STATE_LABEL, STATE_TONE, type UiTextRow } from '../model/uiText'
import { ExactText } from './ExactText'

export interface UiTextDialogProps {
  readonly language: Language
  /** The string to edit or translate; absent to add an English string by hand. */
  readonly row?: UiTextRow | undefined
  readonly onClose: () => void
  /** Something was saved or deleted: the list reloads. */
  readonly onChanged: () => void
}

/**
 * One UI text (Git Issue #43): add an English string, edit one, or write a language's translation of one, then give it
 * a recording. A new string or translation is saved first; the dialog then stays open on it, so its recording can be
 * added in the same visit. Texts are kept exactly as typed, spaces included. A translation also shows its review state,
 * with its approval (piece 2).
 */
export function UiTextDialog({ language, row, onClose, onChanged }: UiTextDialogProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const id = useId()
  const source = language.code === SOURCE_LANGUAGE
  const [record, setRecord] = useState<UiText | null>(row ? row.own : null)
  const [uiKey, setUiKey] = useState(row?.uiKey ?? '')
  const [text, setText] = useState(record?.text ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const english = row && !source ? row.english : null
  const textField = useRef<HTMLTextAreaElement>(null)
  // A new string's Key field goes once it is first saved (the dialog becomes its edit dialog): when it had focus
  // (saved with Enter), focus moves to the text field rather than falling to the page (Git Issue 150).
  const wasSaved = useRef(record !== null)
  useEffect(() => {
    if (wasSaved.current || record === null) return
    wasSaved.current = true
    if (!document.activeElement || document.activeElement === document.body) textField.current?.focus()
  }, [record])
  const keep = english ? placeholdersOf(english.text) : []

  // Once a new string is saved the dialog stays open on it as its edit dialog (Git Issue 150).
  const title = !row && !record
    ? 'Add an English string'
    : source
      ? 'Edit the English string'
      : record
        ? `Edit the ${language.displayName} translation`
        : `Translate into ${language.displayName}`

  const changed = (saved: UiText) => {
    setRecord(saved)
    onChanged()
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const saved = record
        ? await api.uiTexts.update(record.id, { text })
        : await api.uiTexts.create({ languageCode: language.code, uiKey: row?.uiKey ?? uiKey, text })
      toast.show(record ? 'Saved' : source ? 'String added' : 'Translation saved')
      setText(saved.text)
      changed(saved)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!record || busy) return
    const what = source ? 'English string' : `${language.displayName} translation`
    const ok = await confirm({ title: `Delete the ${what} of "${record.uiKey}"?`, confirmLabel: 'Delete', destructive: true })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await api.uiTexts.remove(record.id)
      toast.show('Deleted')
      onChanged()
      onClose()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent dismissOnBackdrop={false} showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {source ? 'As the app shows it: spaces at the start or end are kept.' : 'Spaces at the start or end are kept, as in the English.'}
          </DialogDescription>
        </DialogHeader>
        {row || record ? (
          <Muted>
            Key: <Code>{row?.uiKey ?? record?.uiKey}</Code>
          </Muted>
        ) : null}
        {english ? (
          <Field>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
              English
            </Typography>
            <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 1.5, py: 1 }}>
              <ExactText lang={SOURCE_LANGUAGE} text={english.text} />
            </Box>
          </Field>
        ) : null}
        <Stack component="form" noValidate onSubmit={(event) => void save(event)} sx={{ gap: 1.5 }}>
          {row || record ? null : (
            <Field>
              <Label htmlFor={`${id}-key`}>Key</Label>
              <Input id={`${id}-key`} value={uiKey} onChange={(event) => setUiKey(event.target.value)} aria-describedby={`${id}-key-hint`} spellCheck={false} />
              <Muted id={`${id}-key-hint`}>The app’s key, like common.tryAgain.</Muted>
            </Field>
          )}
          <Field>
            <Label htmlFor={`${id}-text`}>{source ? 'English' : language.displayName}</Label>
            <Textarea
              ref={textField}
              id={`${id}-text`}
              rows={2}
              value={text}
              lang={language.code}
              dir="auto"
              onChange={(event) => setText(event.target.value)}
              aria-describedby={keep.length > 0 ? `${id}-keep` : undefined}
            />
            {keep.length > 0 ? <Muted id={`${id}-keep`}>Keep {keep.join(', ')}: the app fills {keep.length === 1 ? 'it' : 'them'} in.</Muted> : null}
          </Field>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Row>
            <Button type="submit" aria-disabled={busy || undefined}>
              {record ? 'Save' : source ? 'Add' : 'Save translation'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} aria-disabled={busy || undefined}>
              {record ? 'Done' : 'Cancel'}
            </Button>
            {busy ? <Muted>Saving…</Muted> : null}
          </Row>
        </Stack>
        {record && !source ? <Review record={record} edited={text !== record.text} onApproved={changed} /> : null}
        {record ? <Recording record={record} onChanged={changed} /> : <Muted>Save it first to add a recording.</Muted>}
        {record ? (
          <Row>
            <Button type="button" variant="ghost" size="sm" onClick={() => void remove()} aria-disabled={busy || undefined}>
              {source ? 'Delete string' : 'Delete translation'}
            </Button>
          </Row>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

interface ReviewProps {
  readonly record: UiText
  /** The text in the box differs from the saved one: approval waits for it to be saved. */
  readonly edited: boolean
  readonly onApproved: (saved: UiText) => void
}

/**
 * A translation's review (piece 2): its state and its approval. An approval takes the translation as saved, so it waits
 * for an edit to be saved; an out-of-date one shows the English it was written for, and can be approved as it is.
 */
function Review({ record, edited, onApproved }: ReviewProps) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const state = record.state ?? 'draft'

  const approve = async () => {
    if (busy || edited) return
    setBusy(true)
    setProblem(null)
    try {
      const saved = await api.uiTexts.approve(record.id)
      toast.show('Approved')
      onApproved(saved)
    } catch (failure) {
      setProblem(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack component="section" aria-labelledby={`${id}-title`} sx={{ gap: 1 }}>
      <Typography component="h3" variant="subtitle2" id={`${id}-title`}>
        Review
      </Typography>
      <Row>
        <StatusChip tone={STATE_TONE[state]}>{STATE_LABEL[state]}</StatusChip>
        {state === 'approved' ? (
          <Muted>
            Approved by {record.approvedBy ?? 'an editor'}, <LocalTime value={record.approvedAt} />. The app’s file uses it.
          </Muted>
        ) : null}
        {state === 'draft' ? <Muted>Not approved yet: the app’s file uses the English until an editor approves it.</Muted> : null}
        {state === 'outOfDate' ? <Muted>The English changed since. Update the translation, or approve it as it is; until then the app’s file uses the English.</Muted> : null}
      </Row>
      {state === 'outOfDate' && record.sourceText !== null ? (
        <Field>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
            It was written for the English
          </Typography>
          <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 1.5, py: 1 }}>
            <ExactText lang={SOURCE_LANGUAGE} text={record.sourceText} />
          </Box>
        </Field>
      ) : null}
      {state === 'approved' ? null : (
        <Row>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-disabled={busy || edited || undefined}
            aria-describedby={edited ? `${id}-save-first` : undefined}
            onClick={() => void approve()}
          >
            {state === 'outOfDate' ? 'Approve as is' : 'Approve'}
          </Button>
          {edited ? <Muted id={`${id}-save-first`}>Save your change first, then approve it.</Muted> : null}
          {busy ? (
            <Muted>
              <span role="status">Approving…</span>
            </Muted>
          ) : null}
        </Row>
      )}
      {problem ? <ErrorText>{problem}</ErrorText> : null}
    </Stack>
  )
}

/** The string's recording: play it, upload or replace it (checked for type and 5 MB first), or remove it. */
function Recording({ record, onChanged }: { readonly record: UiText; readonly onChanged: (saved: UiText) => void }) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'uploading' | 'removing' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy) return
    const refused = checkFile(file, 'audio')
    setProblem(refused)
    if (refused) return
    setBusy('uploading')
    try {
      const saved = await api.uiTexts.uploadAudio(record.id, file)
      toast.show('Recording saved')
      onChanged(saved)
    } catch (failure) {
      setProblem(errorMessage(failure))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (busy) return
    const ok = await confirm({ title: `Remove the recording of "${record.uiKey}"?`, confirmLabel: 'Remove', destructive: true })
    if (!ok) return
    setProblem(null)
    setBusy('removing')
    try {
      await api.uiTexts.removeAudio(record.id)
      toast.show('Recording removed')
      onChanged({ ...record, hasAudio: false })
    } catch (failure) {
      setProblem(errorMessage(failure))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Stack component="section" aria-labelledby={`${id}-title`} sx={{ gap: 1 }}>
      <Typography component="h3" variant="subtitle2" id={`${id}-title`}>
        Recording
      </Typography>
      {record.hasAudio ? (
        <audio controls preload="metadata" src={api.uiTexts.audioUrl(record.id, record.updatedAt)} />
      ) : (
        <Muted>No recording yet</Muted>
      )}
      <Row>
        <Button type="button" variant="outline" size="sm" aria-disabled={busy !== null || undefined} onClick={() => input.current?.click()}>
          {record.hasAudio ? 'Replace recording' : 'Upload recording'}
        </Button>
        {record.hasAudio ? (
          <Button type="button" variant="ghost" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
            Remove recording
          </Button>
        ) : null}
        <input ref={input} type="file" hidden accept={acceptFor('audio')} aria-label={`Choose the recording of ${record.uiKey}`} onChange={(event) => void pick(event)} />
        {busy ? (
          <Muted>
            <span role="status">{busy === 'uploading' ? 'Uploading…' : 'Removing…'}</span>
          </Muted>
        ) : null}
      </Row>
      {problem ? <ErrorText>{problem}</ErrorText> : null}
    </Stack>
  )
}

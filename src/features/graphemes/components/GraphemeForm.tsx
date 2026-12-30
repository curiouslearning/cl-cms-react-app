import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { useStillChosen } from '@/features/current-language'
import { errorMessage, useApi, type Grapheme, type Language } from '@/shared/api'
import { referencedCountOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ContentText } from '@/shared/ui/content-text'
import { clean } from '@/shared/lib/text'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { Textarea } from '@/shared/ui/textarea'
import { ReferencedNotice } from '@/shared/ui/referenced-notice'
import { useToast } from '@/shared/ui/toast-context'

import { textProblem } from '../model/graphemeRules'

export interface GraphemeFormProps {
  /** `null` to create one. */
  readonly grapheme: Grapheme | null
  readonly language: Language
  readonly editable: boolean
  /** A saved grapheme's new state. */
  readonly onSaved: (grapheme: Grapheme) => void
  /**
   * A grapheme was created. `stillChosen` is false when the person picked another language while the request ran, so
   * the host should not open the new item (spec 007, T022).
   */
  readonly onCreated?: (grapheme: Grapheme, stillChosen: boolean) => void | Promise<void>
  /** A save started or ended; it lasts until what `onCreated` returns is settled. */
  readonly onBusy?: (busy: boolean) => void
  /** The grapheme was deleted. */
  readonly onDeleted?: (grapheme: Grapheme) => void
  /** The form's way out: "Back…" in a card, "Cancel" in a dialog. Shown only when given. */
  readonly onClose?: () => void
  /** The label of that button in a card; default "Close". */
  readonly closeLabel?: string
  /** Whether a saved grapheme offers Delete (default true). */
  readonly allowDelete?: boolean
  /** No card, title or heading: the fields and buttons only, for a dialog that has its own title. */
  readonly bare?: boolean
  /** More fields, between the form's own fields and its buttons (inside the form). */
  readonly extra?: ReactNode
  /** Moves focus to the "Used in" list, after a delete refused because contents use the grapheme (spec 013, US7). */
  readonly onShowUsages?: () => void
}

/** A grapheme's text and notes (spec 007, US2): create, save, delete with confirmation; read-only for contributors. */
export function GraphemeForm({
  grapheme,
  language,
  editable,
  onSaved,
  onCreated,
  onBusy,
  onDeleted,
  onClose,
  closeLabel = 'Close',
  allowDelete = true,
  bare = false,
  extra,
  onShowUsages,
}: GraphemeFormProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const stillChosen = useStillChosen()
  const id = useId()
  const [text, setText] = useState(grapheme?.text ?? '')
  const [notes, setNotes] = useState(grapheme?.notes ?? '')
  const [textError, setTextError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // A delete refused with 409 REFERENCED: how many contents use the grapheme or its sounds (spec 013, US7 scenario 3).
  const [usedBy, setUsedBy] = useState<number | null>(null)
  // One action at a time: Save and Delete are both busy while either is pending (T023).
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const inFlight = useRef(false)
  const quoted = grapheme ? (
    <ContentText lang={grapheme.languageCode}>{grapheme.text}</ContentText>
  ) : null
  const title = grapheme ? <>Grapheme &quot;{quoted}&quot;</> : 'New grapheme'
  const canDelete = Boolean(grapheme) && editable && allowDelete

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const problem = textProblem(text)
    setTextError(problem)
    setError(null)
    if (problem) return
    inFlight.current = true
    setBusy('saving')
    onBusy?.(true)
    try {
      if (grapheme) {
        onSaved(await api.graphemes.update(grapheme.id, { text: clean(text), notes: notes.trim() }))
        toast.show('Grapheme saved')
      } else {
        const created = await api.graphemes.create({ languageCode: language.code, text: clean(text), notes: notes.trim() })
        toast.show(`Grapheme "${created.text}" created`)
        await onCreated?.(created, stillChosen(language.code))
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
      onBusy?.(false)
    }
  }

  const remove = async () => {
    if (!grapheme || inFlight.current) return
    const ok = await confirm({
      title: (
        <>
          Delete grapheme &quot;<ContentText lang={grapheme.languageCode}>{grapheme.text}</ContentText>&quot;?
        </>
      ),
      description: 'Its sounds and its image are deleted with it; their recordings are kept. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok || inFlight.current) return
    setError(null)
    setUsedBy(null)
    inFlight.current = true
    setBusy('deleting')
    try {
      await api.graphemes.remove(grapheme.id)
      toast.show(`Grapheme "${grapheme.text}" deleted`)
      onDeleted?.(grapheme)
    } catch (e) {
      const count = referencedCountOf(e)
      if (count !== null) setUsedBy(count)
      else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const deleteButton = (
    <Button variant="destructive" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
      Delete
    </Button>
  )

  const body = (
    <>
      <Muted>
        Language:{' '}
        {!grapheme || grapheme.languageCode === language.code ? `${language.displayName} (${language.code})` : grapheme.languageCode}
      </Muted>
      {editable ? null : <Muted>Contributors have read-only access to graphemes.</Muted>}
      <Stack component="form" noValidate onSubmit={(e) => void save(e)} sx={{ gap: 1.5 }}>
        <Box component="fieldset" disabled={!editable} sx={{ display: 'grid', gap: 1.5, border: 0, m: 0, p: 0, minWidth: 0 }}>
          <Field>
            <Label htmlFor={`${id}-text`}>Text</Label>
            <Input
              id={`${id}-text`}
              dir="auto"
              lang={language.code}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={textError ? true : undefined}
              aria-describedby={textError ? `${id}-text-error` : undefined}
              autoComplete="off"
            />
            {textError ? <ErrorText id={`${id}-text-error`}>{textError}</ErrorText> : null}
          </Field>
          <Field>
            <Label htmlFor={`${id}-notes`}>Notes</Label>
            <Textarea id={`${id}-notes`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {extra}
        </Box>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {usedBy !== null && grapheme ? <ReferencedNotice what={<>Grapheme &quot;{quoted}&quot;</>} count={usedBy} onShow={onShowUsages} /> : null}
        {editable ? (
          <Row>
            <Button type="submit" aria-disabled={busy !== null || undefined}>
              {grapheme ? 'Save' : 'Create grapheme'}
            </Button>
            {bare && onClose ? (
              <Button type="button" variant="outline" aria-disabled={busy !== null || undefined} onClick={() => (busy ? undefined : onClose())}>
                Cancel
              </Button>
            ) : null}
            {bare && canDelete ? deleteButton : null}
            {busy ? <Muted>{busy === 'saving' ? 'Saving…' : 'Deleting…'}</Muted> : null}
          </Row>
        ) : bare && onClose ? (
          <Row>
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </Row>
        ) : null}
      </Stack>
    </>
  )

  if (bare) return <Stack sx={{ gap: 1.5 }}>{body}</Stack>

  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Row>
            {canDelete ? deleteButton : null}
            {onClose ? (
              <Button variant="outline" size="sm" onClick={onClose}>
                {closeLabel}
              </Button>
            ) : null}
          </Row>
        </Box>
      </Row>
      {body}
    </Card>
  )
}

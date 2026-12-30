import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { useStillChosen } from '@/features/current-language'
import { errorMessage, useApi, type Grapheme, type Language, type Word } from '@/shared/api'
import { referencedCountOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ContentText } from '@/shared/ui/content-text'
import { clean } from '@/shared/lib/text'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { ReferencedNotice } from '@/shared/ui/referenced-notice'
import { useToast } from '@/shared/ui/toast-context'

import { fromWord, soundOptions, toSoundIds, type SegmentOption } from '../model/segments'
import { glossProblem, parseTags, tagsProblem, tagsText, wordTextProblem } from '../model/wordRules'
import { SegmentBuilder, type GraphemesFailure } from './SegmentBuilder'

export interface WordFormProps {
  /** `null` to create one. */
  readonly word: Word | null
  readonly language: Language
  /** The tags a new word starts with. */
  readonly startTags?: readonly string[]
  /** The word's language's graphemes, with their sounds. */
  readonly graphemes: readonly Grapheme[]
  readonly editable: boolean
  /** Set when the language's graphemes couldn't be loaded; the segment builder shows it with a retry. */
  readonly graphemesFailure?: GraphemesFailure | null
  readonly onSaved: (word: Word) => void
  /** A word was created; `stillChosen` is false when another language was picked while the request ran (T022). */
  readonly onCreated?: (word: Word, stillChosen: boolean) => void | Promise<void>
  /** A save started or ended; it lasts until what `onCreated` returns is settled. */
  readonly onBusy?: (busy: boolean) => void
  readonly onDeleted?: (word: Word) => void
  /** The form's way out: "Back…" in a card, "Cancel" in a dialog. Shown only when given. */
  readonly onClose?: () => void
  /** The label of that button in a card; default "Close". */
  readonly closeLabel?: string
  /** Whether a saved word offers Delete (default true). */
  readonly allowDelete?: boolean
  /** No card, title or heading: the fields and buttons only, for a dialog that has its own title. */
  readonly bare?: boolean
  /** More fields, above the form's buttons (inside the form). */
  readonly extra?: ReactNode
  /** Moves focus to the "Used in" list after a delete refused because contents use the word (spec 013, US7). */
  readonly onShowUsages?: () => void
}

/**
 * A word's text, gloss, tags and segments (spec 007, US4; spec 016, FR-029): create, save, delete with confirmation;
 * read-only for contributors. Tags are typed as a comma-separated list.
 */
export function WordForm({
  word,
  language,
  startTags = [],
  graphemes,
  editable,
  graphemesFailure = null,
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
}: WordFormProps) {
  // Without the language's graphemes only the segments are frozen (T030): a saved word keeps its text, audio and
  // Delete, and saving sends the segments it was loaded with. A new word has no segments to keep, so it waits.
  const formEditable = editable && !(graphemesFailure && !word)
  const segmentsEditable = editable && !graphemesFailure
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const stillChosen = useStillChosen()
  const id = useId()
  const [text, setText] = useState(word?.text ?? '')
  const [gloss, setGloss] = useState(word?.gloss ?? '')
  const [tags, setTags] = useState(tagsText(word?.tags ?? startTags))
  const [segments, setSegments] = useState<readonly SegmentOption[]>(() => (word ? fromWord(word) : []))
  const [textError, setTextError] = useState<string | null>(null)
  const [glossError, setGlossError] = useState<string | null>(null)
  const [tagsError, setTagsError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // A delete refused with 409 REFERENCED: how many contents use the word (spec 013, US7 scenario 3).
  const [usedBy, setUsedBy] = useState<number | null>(null)
  // One action at a time: Save and Delete are both busy while either is pending (T023).
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const inFlight = useRef(false)
  const quoted = word ? (
    <ContentText lang={word.languageCode}>{word.text}</ContentText>
  ) : null
  const title = word ? <>Word &quot;{quoted}&quot;</> : 'New word'
  const options = soundOptions(graphemes)
  const canDelete = Boolean(word) && formEditable && allowDelete

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const problem = wordTextProblem(text)
    const tagList = parseTags(tags)
    const glossIssue = glossProblem(gloss)
    const tagsIssue = tagsProblem(tagList)
    setTextError(problem)
    setGlossError(glossIssue)
    setTagsError(tagsIssue)
    setError(null)
    if (problem || glossIssue || tagsIssue) return
    inFlight.current = true
    setBusy('saving')
    onBusy?.(true)
    try {
      const soundIds = toSoundIds(segments)
      // `""` clears a gloss; tags replace the whole list.
      const fields = { gloss: clean(gloss), tags: tagList }
      if (word) {
        const saved = await api.words.update(word.id, { text: clean(text), segments: soundIds, ...fields })
        setSegments(fromWord(saved))
        onSaved(saved)
        toast.show('Word saved')
      } else {
        const created = await api.words.create({ languageCode: language.code, text: clean(text), segments: soundIds, ...fields })
        toast.show(`Word "${created.text}" created`)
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
    if (!word || inFlight.current) return
    const ok = await confirm({
      title: (
        <>
          Delete word &quot;<ContentText lang={word.languageCode}>{word.text}</ContentText>&quot;?
        </>
      ),
      description: 'Its recordings are kept. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok || inFlight.current) return
    setError(null)
    setUsedBy(null)
    inFlight.current = true
    setBusy('deleting')
    try {
      await api.words.remove(word.id)
      toast.show(`Word "${word.text}" deleted`)
      onDeleted?.(word)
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
        {!word || word.languageCode === language.code ? `${language.displayName} (${language.code})` : word.languageCode}
      </Muted>
      {editable ? null : <Muted>Contributors have read-only access to words.</Muted>}
      <Stack component="form" noValidate onSubmit={(e) => void save(e)} sx={{ gap: 1.5 }}>
        <Field>
          <Label htmlFor={`${id}-text`}>Text</Label>
          <Input
            id={`${id}-text`}
            dir="auto"
            lang={language.code}
            value={text}
            disabled={!formEditable}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={textError ? true : undefined}
            aria-describedby={textError ? `${id}-text-error` : undefined}
            autoComplete="off"
          />
          {textError ? <ErrorText id={`${id}-text-error`}>{textError}</ErrorText> : null}
        </Field>
        <Field>
          <Label htmlFor={`${id}-gloss`}>Gloss</Label>
          <Input
            id={`${id}-gloss`}
            dir="auto"
            lang={language.code}
            value={gloss}
            disabled={!formEditable}
            onChange={(e) => setGloss(e.target.value)}
            aria-invalid={glossError ? true : undefined}
            aria-describedby={glossError ? `${id}-gloss-error` : undefined}
            autoComplete="off"
          />
          {glossError ? <ErrorText id={`${id}-gloss-error`}>{glossError}</ErrorText> : null}
        </Field>
        <Field>
          <Label htmlFor={`${id}-tags`}>Tags</Label>
          <Input
            id={`${id}-tags`}
            dir="auto"
            lang={language.code}
            value={tags}
            disabled={!formEditable}
            onChange={(e) => setTags(e.target.value)}
            aria-invalid={tagsError ? true : undefined}
            aria-describedby={`${id}-tags-hint${tagsError ? ` ${id}-tags-error` : ''}`}
            autoComplete="off"
          />
          <Muted id={`${id}-tags-hint`}>Separate tags with commas.</Muted>
          {tagsError ? <ErrorText id={`${id}-tags-error`}>{tagsError}</ErrorText> : null}
        </Field>
        <SegmentBuilder
          text={text}
          segments={segments}
          options={options}
          graphemes={graphemes}
          editable={segmentsEditable}
          failure={graphemesFailure}
          onChange={setSegments}
        />
        {extra}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {usedBy !== null && word ? <ReferencedNotice what={<>Word &quot;{quoted}&quot;</>} count={usedBy} onShow={onShowUsages} /> : null}
        {formEditable ? (
          <Row>
            <Button type="submit" aria-disabled={busy !== null || undefined}>
              {word ? 'Save' : 'Create word'}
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

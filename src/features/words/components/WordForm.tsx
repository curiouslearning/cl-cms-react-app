import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { useStillChosen } from '@/features/current-language'
import { errorMessage, useApi, type Grapheme, type Language, type Word } from '@/shared/api'
import { referencedCountOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { ReferencedNotice } from '@/shared/ui/referenced-notice'
import { useToast } from '@/shared/ui/toast-context'

import { fromWord, soundOptions, toSoundIds, type SegmentOption } from '../model/segments'
import { wordPath, wordTextProblem } from '../model/wordRules'
import { SegmentBuilder, type GraphemesFailure } from './SegmentBuilder'

export interface WordFormProps {
  /** `null` on `/words/new`. */
  readonly word: Word | null
  readonly language: Language
  /** The word's language's graphemes, with their sounds. */
  readonly graphemes: readonly Grapheme[]
  readonly editable: boolean
  /** Set when the language's graphemes couldn't be loaded; the segment builder shows it with a retry. */
  readonly graphemesFailure?: GraphemesFailure | null
  readonly onSaved: (word: Word) => void
  /** Moves focus to the "Used in" list after a delete refused because contents use the word (spec 013, US7). */
  readonly onShowUsages?: () => void
}

/** A word's text and segments (spec 007, US4): create, save, delete with confirmation; read-only for contributors. */
export function WordForm({ word, language, graphemes, editable, graphemesFailure = null, onSaved, onShowUsages }: WordFormProps) {
  // Without the language's graphemes only the segments are frozen (T030): a saved word keeps its text, audio and
  // Delete, and saving sends the segments it was loaded with. A new word has no segments to keep, so it waits.
  const formEditable = editable && !(graphemesFailure && !word)
  const segmentsEditable = editable && !graphemesFailure
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const stillChosen = useStillChosen()
  const id = useId()
  const [text, setText] = useState(word?.text ?? '')
  const [segments, setSegments] = useState<readonly SegmentOption[]>(() => (word ? fromWord(word) : []))
  const [textError, setTextError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // A delete refused with 409 REFERENCED: how many contents use the word (spec 013, US7 scenario 3).
  const [usedBy, setUsedBy] = useState<number | null>(null)
  // One action at a time: Save and Delete are both busy while either is pending (T023).
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const inFlight = useRef(false)
  const title = word ? `Word "${word.text}"` : 'New word'
  const options = soundOptions(graphemes)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const problem = wordTextProblem(text)
    setTextError(problem)
    setError(null)
    if (problem) return
    inFlight.current = true
    setBusy('saving')
    try {
      const soundIds = toSoundIds(segments)
      if (word) {
        const saved = await api.words.update(word.id, { text: text.trim(), segments: soundIds })
        setSegments(fromWord(saved))
        onSaved(saved)
        toast.show('Word saved')
      } else {
        const created = await api.words.create({ languageCode: language.code, text: text.trim(), segments: soundIds })
        toast.show(`Word "${created.text}" created`)
        // Picking another language meanwhile already opened that language's list: stay there (T022).
        if (stillChosen(language.code)) await navigate(wordPath(created.id), { replace: true })
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!word || inFlight.current) return
    const ok = await confirm({
      title: `Delete word "${word.text}"?`,
      description: 'Its audio is deleted with it. This cannot be undone.',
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
      await navigate('/words')
    } catch (e) {
      const count = referencedCountOf(e)
      if (count !== null) setUsedBy(count)
      else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Row>
            {word && formEditable ? (
              <Button variant="destructive" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
                Delete
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to="/words">Back to words</Link>
            </Button>
          </Row>
        </Box>
      </Row>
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
            value={text}
            disabled={!formEditable}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={textError ? true : undefined}
            aria-describedby={textError ? `${id}-text-error` : undefined}
            autoComplete="off"
          />
          {textError ? <ErrorText id={`${id}-text-error`}>{textError}</ErrorText> : null}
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
        {error ? <ErrorText>{error}</ErrorText> : null}
        {usedBy !== null && word ? <ReferencedNotice what={`Word "${word.text}"`} count={usedBy} onShow={onShowUsages} /> : null}
        {formEditable ? (
          <Row>
            <Button type="submit" aria-disabled={busy !== null || undefined}>
              {word ? 'Save' : 'Create word'}
            </Button>
            {busy ? <Muted>{busy === 'saving' ? 'Saving…' : 'Deleting…'}</Muted> : null}
          </Row>
        ) : null}
      </Stack>
    </Card>
  )
}

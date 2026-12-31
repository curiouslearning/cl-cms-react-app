import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import {
  errorMessage,
  RECORDED_TYPES,
  REVIEW_ASSIGNMENT_MAX_ITEMS,
  REVIEW_CHECKLISTS,
  REVIEW_STATES,
  useApi,
  type AssignableReviewer,
  type Language,
  type RecordedType,
  type ReviewAssignment,
  type ReviewChecklist,
  type ReviewState,
} from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { REVIEW_LABELS } from '@/shared/lib/reviewLabels'
import { Button } from '@/shared/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FormDialog } from '@/shared/ui/form-dialog'
import { Input } from '@/shared/ui/input'
import { ErrorText, FieldGrid, Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { CHECKLIST_LABELS, KINDS } from '../model/assignmentWords'
import { refusalOf, TITLE_MAX, type FormProblem } from '../model/formProblem'
import { DueField, FormField, ReviewerField } from './AssignmentForm'

const FIELDS = ['language', 'selection', 'selection.from', 'selection.to', 'checklist', 'reviewerId', 'dueOn', 'title'] as const

/** The most items the API lists at once. */
const LIST_MAX = 200

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`
const wholeNumber = (text: string): number | null => (/^\d{1,7}$/.test(text.trim()) && Number(text) >= 1 ? Number(text) : null)

export interface NewAssignmentDialogProps {
  readonly onClose: () => void
  readonly onCreated: (assignment: ReviewAssignment) => void
}

/** Git Issue 62 (US1): "New assignment" for editors: a range of one kind of item, what to check, who and by when. */
export function NewAssignmentDialog({ open, ...form }: NewAssignmentDialogProps & { readonly open: boolean }) {
  return open ? <Choices {...form} /> : null
}

function Choices({ onClose, onCreated }: NewAssignmentDialogProps) {
  const api = useApi()
  const [saving, setSaving] = useState(false)
  const choices = useAsync(async () => {
    const [languages, people] = await Promise.all([loadPickableLanguages(api), api.reviewAssignments.reviewers()])
    return { languages, people }
  }, [api])
  return (
    <FormDialog saving={saving} onClose={onClose}>
      <DialogHeader>
        <DialogTitle>New assignment</DialogTitle>
        <DialogDescription>The items are fixed when you assign them: one added to the library later does not join.</DialogDescription>
      </DialogHeader>
      {choices.status === 'loading' ? (
        <LoadState />
      ) : choices.status === 'error' ? (
        <LoadFailure message={`Couldn't load the languages and people: ${errorMessage(choices.error)}`} onRetry={choices.reload} retryLabel="Try again: load the languages and people" />
      ) : (
        <NewAssignmentForm {...choices.data} saving={saving} setSaving={setSaving} onClose={onClose} onCreated={onCreated} />
      )}
    </FormDialog>
  )
}

function NewAssignmentForm({
  languages,
  people,
  saving,
  setSaving,
  onClose,
  onCreated,
}: NewAssignmentDialogProps & {
  readonly languages: readonly Language[]
  readonly people: readonly AssignableReviewer[]
  readonly saving: boolean
  readonly setSaving: (saving: boolean) => void
}) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [language, setLanguage] = useState('')
  const [type, setType] = useState<RecordedType>('word')
  const [review, setReview] = useState<ReviewState | 'changed' | ''>('')
  const [from, setFrom] = useState('1')
  // Null until typed in: it follows the number of items there are.
  const [typedTo, setTo] = useState<string | null>(null)
  const [checklist, setChecklist] = useState<ReviewChecklist>('text-audio')
  const [reviewerId, setReviewerId] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState<FormProblem | null>(null)

  const count = useAsync(
    async () => (language === '' ? null : (await api.library.assets({ language, type, ...(review === '' ? {} : { review }), limit: 1 })).total),
    [api, language, type, review],
  )
  const total = count.status === 'ready' ? count.data : null
  const to = typedTo ?? (total ? String(Math.min(total, REVIEW_ASSIGNMENT_MAX_ITEMS)) : '')
  const kind = KINDS[type]
  // "To number" is about to be filled in: submitting now would call it missing.
  const counting = language !== '' && typedTo === null && count.status === 'loading'

  // "Audio only" asks nothing about the text, so a changed item of the range stays marked, whatever is answered.
  const uncleared = useAsync(async () => {
    const [first, last] = [wholeNumber(from), wholeNumber(to)]
    if (checklist !== 'audio' || language === '' || first === null || last === null || last - first >= REVIEW_ASSIGNMENT_MAX_ITEMS) return false
    for (let at = first; at <= last; at += LIST_MAX) {
      const { items } = await api.library.assets({ language, type, ...(review === '' ? {} : { review }), limit: Math.min(LIST_MAX, last - at + 1), offset: at - 1 })
      if (items.some((asset) => asset.review.changedSince)) return true
      if (items.length < LIST_MAX) return false
    }
    return false
  }, [api, language, type, review, checklist, from, to])

  // The field a problem is about takes the focus.
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (problem?.field != null) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problem])
  const problemOf = (...fields: string[]) => (problem?.field != null && fields.includes(problem.field) ? problem.message : null)

  const checked = (): FormProblem | null => {
    const [first, last] = [wholeNumber(from), wholeNumber(to)]
    if (language === '') return { field: 'language', message: 'Choose a language.' }
    if (total === 0) return { field: 'selection.from', message: `There are no ${kind.many} to assign here.` }
    if (first === null) return { field: 'selection.from', message: 'Give a number from 1.' }
    if (last === null) return { field: 'selection.to', message: 'Give a number from 1.' }
    if (last < first) return { field: 'selection.to', message: 'The range ends before it starts.' }
    if (last - first >= REVIEW_ASSIGNMENT_MAX_ITEMS) return { field: 'selection.to', message: `One assignment holds at most ${String(REVIEW_ASSIGNMENT_MAX_ITEMS)} items.` }
    if (reviewerId === '') return { field: 'reviewerId', message: 'Choose a reviewer.' }
    if (dueOn === '') return { field: 'dueOn', message: 'Choose a due date.' }
    return null
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const wrong = checked()
    setProblem(wrong)
    if (wrong !== null) return
    setSaving(true)
    try {
      const { assignment, leftOut } = await api.reviewAssignments.create({
        language,
        selection: { type, ...(review === '' ? {} : { review }), from: Number(from), to: Number(to) },
        checklist,
        reviewerId,
        dueOn,
        ...(title.trim() === '' ? {} : { title: title.trim() }),
      })
      toast.show(leftOut === 0 ? 'Review assigned' : `Review assigned. ${String(leftOut)} without a recording ${leftOut === 1 ? 'was' : 'were'} left out.`)
      onCreated(assignment)
    } catch (error) {
      setProblem(refusalOf(error, 'assign the review', FIELDS))
      setSaving(false)
    }
  }

  return (
    <Stack component="form" ref={form} noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
      <FieldGrid>
        <FormField id={`${id}-language`} label="Language" problem={problemOf('language')}>
          {(aria) => (
            <NativeSelect {...aria} required value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="">Choose a language</option>
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.displayName}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField id={`${id}-kind`} label="Kind of item" problem={null}>
          {(aria) => (
            <NativeSelect {...aria} value={type} onChange={(e) => setType(RECORDED_TYPES.find((t) => t === e.target.value) ?? 'word')}>
              {RECORDED_TYPES.map((t) => (
                <option key={t} value={t}>
                  {capital(KINDS[t].many)}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField id={`${id}-review`} label="Review status" problem={null}>
          {(aria) => (
            <NativeSelect {...aria} value={review} onChange={(e) => setReview(([...REVIEW_STATES, 'changed'] as const).find((s) => s === e.target.value) ?? '')}>
              <option value="">Any status</option>
              {REVIEW_STATES.map((s) => (
                <option key={s} value={s}>
                  {REVIEW_LABELS[s]}
                </option>
              ))}
              <option value="changed">Changed since its review</option>
            </NativeSelect>
          )}
        </FormField>
        <FormField id={`${id}-checklist`} label="What to check" problem={problemOf('checklist')}>
          {(aria) => (
            <NativeSelect {...aria} value={checklist} onChange={(e) => setChecklist(REVIEW_CHECKLISTS.find((c) => c === e.target.value) ?? 'text-audio')}>
              {REVIEW_CHECKLISTS.map((c) => (
                <option key={c} value={c}>
                  {CHECKLIST_LABELS[c]}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField id={`${id}-from`} label="From number" problem={problemOf('selection', 'selection.from')}>
          {(aria) => <Input {...aria} inputMode="numeric" required value={from} onChange={(e) => setFrom(e.target.value)} />}
        </FormField>
        <FormField id={`${id}-to`} label="To number" problem={problemOf('selection.to')}>
          {(aria) => <Input {...aria} inputMode="numeric" required value={to} onChange={(e) => setTo(e.target.value)} />}
        </FormField>
      </FieldGrid>
      {/* In the page from the start, so a screen reader hears each new count. */}
      <Box role="status">
        <Muted>
          {count.status === 'error'
            ? "Couldn't count the items. You can still give a range."
            : total === null
              ? `Numbers count in the library's order, by text. One assignment holds at most ${String(REVIEW_ASSIGNMENT_MAX_ITEMS)}.`
              : total === 0
                ? `There are no ${kind.many} to assign here.`
                : `There ${total === 1 ? `is 1 ${kind.one}` : `are ${String(total)} ${kind.many}`} to choose from, in the library's order, by text. One assignment holds at most ${String(REVIEW_ASSIGNMENT_MAX_ITEMS)}.`}
        </Muted>
        {uncleared.status === 'ready' && uncleared.data ? <Muted>Some of these items changed since their last review. &quot;Audio only&quot; does not clear that: choose &quot;Text and audio&quot; or &quot;Text only&quot;.</Muted> : null}
      </Box>
      <FieldGrid>
        <ReviewerField id={`${id}-reviewer`} people={people} value={reviewerId} onChange={(e) => setReviewerId(e.target.value)} problem={problemOf('reviewerId')} />
        <DueField id={`${id}-due`} value={dueOn} onChange={setDueOn} problem={problemOf('dueOn')} />
      </FieldGrid>
      <FormField id={`${id}-title`} label="Title (optional)" hint="Left empty, it is made from the language, the kind and the numbers." problem={problemOf('title')}>
        {(aria) => <Input {...aria} maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </FormField>
      {problem !== null && problem.field === null ? <ErrorText>{problem.message}</ErrorText> : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || counting}>
          Assign
        </Button>
      </DialogFooter>
    </Stack>
  )
}

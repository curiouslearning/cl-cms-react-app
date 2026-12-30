import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { ApiError, errorMessage, useApi, type ReviewAssignment, type ReviewAssignmentChange } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FormDialog } from '@/shared/ui/form-dialog'
import { Input } from '@/shared/ui/input'
import { ErrorText } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { refusalOf, TITLE_MAX, type FormProblem } from '../model/formProblem'
import { DueField, FormField, ReviewerField } from './AssignmentForm'

export interface AssignmentActionsProps {
  readonly assignment: ReviewAssignment
  readonly onSaved: (assignment: ReviewAssignment) => void
  /** Reads the assignment again; false when it couldn't be read. */
  readonly reload: () => Promise<boolean>
}

/** Git Issue 62 (US4): what an editor changes about an assignment: its title, due date and reviewer, or cancelling it while it is not done. */
export function AssignmentActions({ assignment, onSaved, reload }: AssignmentActionsProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const [changing, setChanging] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const cancel = async () => {
    if (cancelling) return
    const ok = await confirm({
      title: `Cancel ${assignment.title}?`,
      description: 'It takes no more answers, and it cannot be opened again. The answers so far and the review statuses they set stay.',
      confirmLabel: 'Cancel the assignment',
      cancelLabel: 'Keep it',
      destructive: true,
    })
    if (!ok) return
    setCancelling(true)
    try {
      onSaved(await api.reviewAssignments.update(assignment.id, { cancelled: true }))
      toast.show('Assignment cancelled')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) await reload()
      toast.show(`Couldn't cancel the assignment: ${errorMessage(error)}`, 'error')
      setCancelling(false)
    }
  }

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      <Button variant="outline" size="sm" onClick={() => setChanging(true)}>
        Change
      </Button>
      {assignment.state === 'done' ? null : (
        <Button variant="outline" size="sm" aria-disabled={cancelling || undefined} onClick={() => void cancel()}>
          Cancel assignment
        </Button>
      )}
      {changing ? (
        <ChangeDialog
          assignment={assignment}
          reload={reload}
          onClose={() => setChanging(false)}
          onSaved={(saved) => {
            setChanging(false)
            onSaved(saved)
            toast.show('Assignment changed')
          }}
        />
      ) : null}
    </Box>
  )
}

const FIELDS = ['title', 'dueOn', 'reviewerId'] as const

function ChangeDialog({ assignment, reload, onClose, onSaved }: AssignmentActionsProps & { readonly onClose: () => void }) {
  const api = useApi()
  const id = useId()
  const people = useAsync(() => api.reviewAssignments.reviewers(), [api])
  const [typed, setTyped] = useState<ReviewAssignmentChange>({})
  const [problem, setProblem] = useState<FormProblem | null>(null)
  const [saving, setSaving] = useState(false)
  // Cancelled meanwhile: the page shows it once the dialog is closed, as loading it now would take the typing away.
  const outdated = useRef(false)
  const close = () => {
    if (outdated.current) void reload()
    onClose()
  }
  const title = typed.title ?? assignment.title
  const dueOn = typed.dueOn ?? assignment.dueOn
  const reviewerId = typed.reviewerId ?? assignment.reviewer?.id ?? ''

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (problem?.field != null) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problem])
  const problemOf = (field: string) => (problem?.field === field ? problem.message : null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const wrong: FormProblem | null =
      title.trim() === ''
        ? { field: 'title', message: 'Give the assignment a title.' }
        : reviewerId === ''
          ? { field: 'reviewerId', message: 'Choose a reviewer.' }
          : dueOn === ''
            ? { field: 'dueOn', message: 'Choose a due date.' }
            : null
    setProblem(wrong)
    if (wrong !== null) return
    const change: ReviewAssignmentChange = {
      ...(title.trim() === assignment.title ? {} : { title: title.trim() }),
      ...(dueOn === assignment.dueOn ? {} : { dueOn }),
      ...(reviewerId === assignment.reviewer?.id ? {} : { reviewerId }),
    }
    if (Object.keys(change).length === 0) {
      close()
      return
    }
    setSaving(true)
    try {
      onSaved(await api.reviewAssignments.update(assignment.id, change))
    } catch (error) {
      outdated.current = error instanceof ApiError && error.status === 409
      setProblem(refusalOf(error, 'change the assignment', FIELDS))
      setSaving(false)
    }
  }

  return (
    <FormDialog saving={saving} onClose={close}>
      <Stack component="form" ref={form} noValidate onSubmit={(e) => void submit(e)} sx={{ gap: 2 }}>
        <DialogHeader>
          <DialogTitle>Change the assignment</DialogTitle>
          <DialogDescription>The answers so far stay. A new reviewer goes on with the rest.</DialogDescription>
        </DialogHeader>
        {people.status === 'loading' ? (
          <LoadState />
        ) : people.status === 'error' ? (
          <LoadFailure message={`Couldn't load the people: ${errorMessage(people.error)}`} onRetry={people.reload} retryLabel="Try again: load the people" />
        ) : (
          <>
            <FormField id={`${id}-title`} label="Title" problem={problemOf('title')}>
              {(aria) => <Input {...aria} required maxLength={TITLE_MAX} value={title} onChange={(e) => setTyped({ ...typed, title: e.target.value })} />}
            </FormField>
            <DueField id={`${id}-due`} value={dueOn} onChange={(day) => setTyped({ ...typed, dueOn: day })} problem={problemOf('dueOn')} />
            <ReviewerField
              id={`${id}-reviewer`}
              people={people.data}
              current={assignment.reviewer}
              value={reviewerId}
              onChange={(e) => setTyped({ ...typed, reviewerId: e.target.value })}
              problem={problemOf('reviewerId')}
            />
          </>
        )}
        {problem !== null && problem.field === null ? <ErrorText>{problem.message}</ErrorText> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || people.status !== 'ready'}>
            Save
          </Button>
        </DialogFooter>
      </Stack>
    </FormDialog>
  )
}

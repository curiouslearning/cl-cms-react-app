import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isNotFound, useApi, type ReviewAssignment, type ReviewAssignmentWithItems, type ReviewCheck } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'
import { StatusChip } from '@/shared/ui/status-chip'
import { useToast } from '@/shared/ui/toast-context'
import { useLeaveGuard, useUnsavedChanges } from '@/shared/ui/unsaved-changes-context'

import { isChanged, type AnswerDraft, type AnswerDrafts } from '../model/answers'
import { CHECKLIST_LABELS, itemText, nextOpenItem, progressText, STATE_LABELS, STATE_TONES } from '../model/assignmentWords'
import { AssignmentActions } from './AssignmentActions'
import { ItemList } from './ItemList'
import { ItemPanel } from './ItemPanel'

const LIST = '/review-assignments'

/** `/review-assignments/:id` (Git Issue 62, R-65): one assignment, its items and, for its reviewer, the checklist. */
export function AssignmentPage() {
  const { id = '' } = useParams()
  return (
    <>
      <PageHeader title="Review assignments" actions={<ListLink />} />
      <Loaded key={id} id={id} />
    </>
  )
}

/** Back to the list. With answers not saved it asks first; a click for a new tab or window is the browser's. */
function ListLink() {
  const guard = useLeaveGuard()
  const leave = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !guard.unsaved()) return
    event.preventDefault()
    void guard.leave(LIST)
  }
  return (
    <RouterLink to={LIST} onClick={leave}>
      All review assignments
    </RouterLink>
  )
}

function Loaded({ id }: { readonly id: string }) {
  const api = useApi()
  const result = useAsync(() => api.reviewAssignments.get(id), [api, id])
  if (result.status === 'loading') {
    return (
      <Panel title="Review assignment">
        <LoadState />
      </Panel>
    )
  }
  if (result.status === 'error') {
    return (
      <Panel title="Review assignment">
        {isNotFound(result.error) || (result.error instanceof ApiError && result.error.status === 400) ? (
          // Trying again can't help: the address holds no id (400) or no assignment has it.
          <Muted>This review assignment doesn&apos;t exist. Check the address, or choose one from the list.</Muted>
        ) : (
          <LoadFailure message={`Couldn't load the review assignment: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the review assignment" />
        )}
      </Panel>
    )
  }
  return (
    <AssignmentView
      assignment={result.data}
      onChanged={(update) => result.setData(update)}
      reload={() =>
        // Not `result.reload()`: when that fails the error takes the page's place, and what was typed goes with it.
        api.reviewAssignments.get(id).then(
          (now) => {
            result.setData(() => now)
            return true
          },
          () => false,
        )
      }
    />
  )
}

function Panel({ title, chip, actions, children }: { readonly title: string; readonly chip?: ReactNode; readonly actions?: ReactNode; readonly children: ReactNode }) {
  const headingId = useId()
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, mb: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography component="h2" variant="h2" id={headingId} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          {chip}
        </Box>
        {actions}
      </Box>
      {children}
    </Box>
  )
}

function AssignmentView({
  assignment,
  onChanged,
  reload,
}: {
  readonly assignment: ReviewAssignmentWithItems
  readonly onChanged: (update: (now: ReviewAssignmentWithItems) => ReviewAssignmentWithItems) => void
  /** Reads the assignment again; false when it couldn't be read, and the one on screen stays. */
  readonly reload: () => Promise<boolean>
}) {
  const user = useCurrentUser()
  const toast = useToast()
  const names = useLanguageNames()
  const editable = canEdit(user.role)
  const { items, language, checklist, reviewer, dueOn, state, progress, createdAt, createdBy } = assignment
  const mine = reviewer !== null && reviewer.email.toLowerCase() === user.email.toLowerCase()
  const answering = mine && reviewer.canReview && state !== 'cancelled'

  // The first item with work left, until one is chosen.
  const [chosen, setChosen] = useState<string | null>(null)
  const current = items.find((i) => i.assetId === chosen) ?? items.find((i) => itemText(i) === 'To do') ?? items[0]
  /** The heading of an item opened by "Save and next" takes the focus; one chosen from the list leaves it there. */
  const takeFocus = useRef(false)

  const [drafts, setDrafts] = useState<AnswerDrafts>({})
  const setDraft = (checkId: string, draft: AnswerDraft | null) =>
    setDrafts((now) => {
      const { [checkId]: _gone, ...others } = now
      return draft === null ? others : { ...others, [checkId]: draft }
    })
  const written = (checks: readonly ReviewCheck[]) => checks.some((c) => isChanged(c, drafts))
  useUnsavedChanges(answering && items.some((i) => written(i.checks)), 'The answers you have not saved will be lost.')

  const merge = (saved: ReviewAssignment) => onChanged((now) => ({ ...now, ...saved }))

  return (
    <>
      <Panel
        title={assignment.title}
        chip={<StatusChip tone={STATE_TONES[state]}>{STATE_LABELS[state]}</StatusChip>}
        actions={editable && state !== 'cancelled' ? <AssignmentActions assignment={assignment} onSaved={merge} reload={reload} /> : null}
      >
        <Box sx={{ typography: 'body2' }}>
          {`${languageNameOf(names.status === 'ready' ? names.data : null, language)} · ${CHECKLIST_LABELS[checklist]} · Due `}
          <time dateTime={dueOn}>{dueOn}</time>
          {reviewer === null ? null : ` · ${mine ? 'Assigned to you' : `Assigned to ${reviewer.email}`}`}
        </Box>
        {/* In the page from the start, so a screen reader hears the progress after each save. */}
        <Box role="status" sx={{ typography: 'body2' }}>
          {progressText(progress)}
        </Box>
        <Muted>
          Made <LocalTime value={createdAt} />
          {createdBy === null ? null : ` by ${createdBy}`}
        </Muted>
        {reviewer !== null && !reviewer.canReview ? <Typography variant="body2">{`${reviewer.email} can no longer review. ${editable && state !== 'cancelled' ? 'Give the rest to someone else.' : ''}`}</Typography> : null}
        {answering || state === 'cancelled' ? null : <Muted>Only the person it is assigned to can answer.</Muted>}
        {state === 'cancelled' ? <Muted>It was cancelled, so it takes no more answers. The review statuses already set stay.</Muted> : null}
      </Panel>
      {current ? (
        <Box
          sx={(theme) => ({
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: 'minmax(220px, 1fr) minmax(0, 3fr)',
            [theme.breakpoints.down('md')]: { gridTemplateColumns: 'minmax(0, 1fr)' },
          })}
        >
          <ItemList items={items} lang={language} current={current.assetId} isWritten={(item) => answering && written(item.checks)} onChoose={setChosen} />
          <ItemPanel
            key={current.assetId}
            assignmentId={assignment.id}
            item={current}
            position={items.indexOf(current) + 1}
            count={items.length}
            lang={language}
            answering={answering}
            drafts={drafts}
            onDraft={setDraft}
            takeFocus={() => {
              const wanted = takeFocus.current
              takeFocus.current = false
              return wanted
            }}
            onAnswered={(saved, check) => {
              // Stay on the item while its other answers are sent, also when this was the last open one.
              setChosen(current.assetId)
              onChanged((now) => ({
                ...now,
                ...saved,
                items: now.items.map((i) => (i.assetId === current.assetId ? { ...i, checks: i.checks.map((c) => (c.id === check.id ? check : c)) } : i)),
              }))
            }}
            onDone={() => {
              const next = nextOpenItem(items, current.assetId)
              if (next === null) {
                toast.show('Saved. No item is left to check.')
                return
              }
              takeFocus.current = true
              setChosen(next.assetId)
            }}
            reload={reload}
          />
        </Box>
      ) : null}
    </>
  )
}

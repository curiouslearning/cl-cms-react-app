import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useLocation, useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isNotFound, useApi, type ReviewAssignment, type ReviewAssignmentWithItems, type ReviewCheck } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'
import { TitledPanel } from '@/shared/ui/titled-panel'
import { useToast } from '@/shared/ui/toast-context'
import { useLeaveGuard, useUnsavedChanges } from '@/shared/ui/unsaved-changes-context'

import { isChanged, type AnswerDraft, type AnswerDrafts } from '../model/answers'
import { CHECKLIST_LABELS, finishedText, isOpen, nextOpenItem, progressText, STATE_LABELS, STATE_TONES } from '../model/assignmentWords'
import { isJustMade } from '../model/justMade'
import { AssignmentActions } from './AssignmentActions'
import { ItemList } from './ItemList'
import { ItemPanel } from './ItemPanel'

const LIST = '/review-assignments'
/** The most items the API lists at once. */
const LIST_MAX = 200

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
      <TitledPanel title="Review assignment">
        <LoadState />
      </TitledPanel>
    )
  }
  if (result.status === 'error') {
    return (
      <TitledPanel title="Review assignment">
        {isNotFound(result.error) || (result.error instanceof ApiError && result.error.status === 400) ? (
          // Trying again can't help: the address holds no id (400) or no assignment has it.
          <Muted>This review assignment doesn&apos;t exist. Check the address, or choose one from the list.</Muted>
        ) : (
          <LoadFailure message={`Couldn't load the review assignment: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the review assignment" />
        )}
      </TitledPanel>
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
  const api = useApi()
  const names = useLanguageNames()
  const editable = canEdit(user.role)
  const { items, language, checklist, reviewer, dueOn, state, progress, createdAt, createdBy } = assignment
  const mine = reviewer !== null && reviewer.email.toLowerCase() === user.email.toLowerCase()
  const answering = mine && reviewer.canReview && state !== 'cancelled'

  const title = useRef<HTMLHeadingElement>(null)
  const { state: arrival }: { readonly state: unknown } = useLocation()
  const justMade = isJustMade(arrival)
  useEffect(() => {
    if (justMade) title.current?.focus()
  }, [justMade])
  // Cancelling takes the buttons away, also when it is refused as the last answer came first, and a refused save can take
  // the form away: the focus would be nowhere.
  const changeable = editable && state !== 'cancelled'
  const cancellable = changeable && state !== 'done'
  const could = useRef({ cancellable, answering })
  useEffect(() => {
    const lost = (could.current.cancellable && !cancellable) || (could.current.answering && !answering)
    could.current = { cancellable, answering }
    if (lost && (document.activeElement === null || document.activeElement === document.body)) title.current?.focus()
  }, [cancellable, answering])

  // The first item with work left, until one is chosen.
  const [chosen, setChosen] = useState<string | null>(null)
  const current = items.find((i) => i.assetId === chosen) ?? items.find(isOpen) ?? items[0]
  /** The shown item's answers are being sent: it stays until they are stored or refused. */
  const [saving, setSaving] = useState(false)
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

  /** The assignment doesn't say which of its items changed after they were answered; the library does. */
  const finished = async () => {
    const type = items[0]?.type
    if (type === undefined) return
    const own = new Set(items.map((i) => i.assetId))
    let changed = 0
    try {
      for (let offset = 0, total = 1; offset < total; offset += LIST_MAX) {
        const page = await api.library.assets({ language, type, review: 'changed', limit: LIST_MAX, offset })
        total = page.total
        changed += page.items.filter(({ id }) => own.has(id)).length
      }
    } catch {
      toast.show('Saved.')
      return
    }
    toast.show(finishedText(changed))
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <TitledPanel
        title={assignment.title}
        headingRef={title}
        chip={<StatusChip tone={STATE_TONES[state]}>{STATE_LABELS[state]}</StatusChip>}
        actions={changeable ? <AssignmentActions assignment={assignment} onSaved={merge} reload={reload} /> : null}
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
        {reviewer !== null && !reviewer.canReview ? <Typography variant="body2">{`${reviewer.email} can no longer review. ${changeable ? 'Give the rest to someone else.' : ''}`}</Typography> : null}
        {answering || state === 'cancelled' ? null : <Muted>Only the person it is assigned to can answer.</Muted>}
        {state === 'cancelled' ? <Muted>It was cancelled, so it takes no more answers. The review statuses already set stay.</Muted> : null}
      </TitledPanel>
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
          <ItemList items={items} lang={language} current={current.assetId} locked={saving} isWritten={(item) => answering && written(item.checks)} onChoose={setChosen} />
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
            saving={saving}
            onSaving={(sending) => {
              // Named from here on, so it stays also when an answer leaves another item as the first with work left.
              if (sending) setChosen(current.assetId)
              setSaving(sending)
            }}
            onReloaded={({ assetId, type, text, deleted, checks }) =>
              onChanged((now) => ({ ...now, items: now.items.map((i) => (i.assetId === assetId ? { assetId, type, text, deleted, checks } : i)) }))
            }
            onAnswered={(saved, check) => {
              onChanged((now) => ({
                ...now,
                ...saved,
                items: now.items.map((i) => (i.assetId === current.assetId ? { ...i, checks: i.checks.map((c) => (c.id === check.id ? check : c)) } : i)),
              }))
            }}
            onDone={(complete) => {
              const next = nextOpenItem(items, current.assetId)
              if (next === null) {
                if (complete) void finished()
                else toast.show('Saved. The rest of this item is still to answer.')
                return
              }
              takeFocus.current = true
              setChosen(next.assetId)
            }}
            reload={reload}
          />
        </Box>
      ) : null}
    </Box>
  )
}

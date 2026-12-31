import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { useCurrentUser } from '@/features/auth'
import {
  errorMessage,
  isReviewedContentChanged,
  useApi,
  type ReviewAnswer,
  type ReviewAssignment,
  type ReviewAssignmentItem,
  type ReviewAssignmentItemDetail,
  type ReviewCheck,
} from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'

import { answerOf, answerProblem, isChanged, unsavedText, verdictsFor, type AnswerDraft, type AnswerDrafts } from '../model/answers'
import { questionOf, VERDICT_LABELS } from '../model/assignmentWords'
import { CheckForm } from './CheckForm'

const CHANGED = 'This item changed after you opened it. It was loaded again: look at it and answer again.'
const CHANGED_SINCE_ANSWERED = 'This item changed after you answered it, so your answer was cleared: look at it and answer again.'
const CHANGED_NOT_LOADED = "This item changed after you opened it, but it couldn't be loaded again. Try again in a moment."

type Recording = ReviewAssignmentItemDetail['recordings'][number]

const recordingIn = ({ recordings }: ReviewAssignmentItemDetail, { soundId }: ReviewCheck): Recording | null => recordings.find((r) => r.soundId === soundId) ?? null

/** What the check is about changed after its review status was set. */
const changedIn = (item: ReviewAssignmentItemDetail, check: ReviewCheck) => (check.subject === 'text' ? item.changedSince : recordingIn(item, check)?.changedSince === true)

/** Names what an answer to the check is about, as the API does: the content, and the recording's version. */
const aboutOf = (item: ReviewAssignmentItemDetail, check: ReviewCheck) => `${item.contentMarker ?? ''}/${check.subject === 'text' ? '' : (recordingIn(item, check)?.audioVersionId ?? '')}`

/** The answers a check takes on the item as it is; none for one that was answered and whose subject is gone. */
const verdictsIn = (item: ReviewAssignmentItemDetail, check: ReviewCheck) => verdictsFor(check, !item.deleted && (check.subject === 'text' || recordingIn(item, check) !== null))

/** Its answer set a status for content that changed since: it is asked again, and the same answer counts. */
const askedAgainIn = (item: ReviewAssignmentItemDetail, check: ReviewCheck) => (check.verdict === 'ok' || check.verdict === 'problem') && changedIn(item, check)

/** What stays of an answer once its item changed: the comment, to be answered again. Nothing when the comment is the stored one and the check is closed, or asked again anyway. */
const clearedFor = (now: ReviewAssignmentItemDetail, check: ReviewCheck, { comment }: AnswerDraft): AnswerDraft | null =>
  comment.trim() === (check.comment ?? '') && (verdictsIn(now, check).length === 0 || askedAgainIn(now, check)) ? null : { verdict: null, comment, again: true }

/** It says "Your comment is kept" for a comment that is still to be saved, on a check that can be answered. */
const isKept = (now: ReviewAssignmentItemDetail, check: ReviewCheck, cleared: AnswerDraft | null) => cleared !== null && cleared.comment.trim() !== '' && verdictsIn(now, check).length > 0

export interface ItemPanelProps {
  readonly assignmentId: string
  readonly item: ReviewAssignmentItem
  /** Its place in the assignment, from 1. */
  readonly position: number
  readonly count: number
  readonly lang: string
  /** The reader is the reviewer, and the assignment takes answers. */
  readonly answering: boolean
  readonly drafts: AnswerDrafts
  readonly onDraft: (checkId: string, draft: AnswerDraft | null) => void
  readonly saving: boolean
  /** Its answers are being sent, or no longer. */
  readonly onSaving: (saving: boolean) => void
  /** True once, for an item opened by "Save and next". */
  readonly takeFocus: () => boolean
  /** The item was read again, as it had changed. */
  readonly onReloaded: (item: ReviewAssignmentItem) => void
  /** One answer is stored: the assignment as it is now, and the check. */
  readonly onAnswered: (saved: ReviewAssignment, check: ReviewCheck) => void
  /** Every answer given is stored; `complete`: none of the item's checks is left to answer. */
  readonly onDone: (complete: boolean) => void
  /** Reads the assignment again; false when it couldn't be read. */
  readonly reload: () => Promise<boolean>
}

/** Git Issue 62 (US2): the item to check, as it is now: what a learner sees and hears, then a question about each. */
export function ItemPanel(props: ItemPanelProps) {
  const { assignmentId, item, position, count, lang, takeFocus } = props
  const api = useApi()
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus()) heading.current?.focus()
  }, [takeFocus])
  const detail = useAsync(() => api.reviewAssignments.item(assignmentId, item.assetId), [api, assignmentId, item.assetId])
  const text = detail.status === 'ready' ? detail.data.text : item.text
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <Box>
        <Muted>{`Item ${String(position)} of ${String(count)}`}</Muted>
        <Typography component="h3" variant="h2" id={headingId} ref={heading} tabIndex={-1} sx={{ overflowWrap: 'anywhere' }}>
          <ContentText lang={lang}>{text}</ContentText>
        </Typography>
      </Box>
      {detail.status === 'loading' ? (
        <LoadState />
      ) : detail.status === 'error' ? (
        <LoadFailure message={`Couldn't load the item: ${errorMessage(detail.error)}`} onRetry={detail.reload} retryLabel="Try again: load the item" />
      ) : (
        <Checks
          {...props}
          detail={detail.data}
          onLoaded={(now) => detail.setData(() => now)}
          onCheck={(check) =>
            detail.setData((now) => {
              // Yes and Problem review what the check is about as it is now; a skip reviews nothing.
              const reviewed = check.verdict !== 'skipped'
              return {
                ...now,
                checks: now.checks.map((c) => (c.id === check.id ? check : c)),
                changedSince: now.changedSince && !(reviewed && check.subject === 'text'),
                recordings: now.recordings.map((r) => (reviewed && check.subject === 'recording' && r.soundId === check.soundId ? { ...r, changedSince: false } : r)),
              }
            })
          }
        />
      )}
    </Box>
  )
}

function Checks({
  assignmentId,
  lang,
  answering,
  drafts,
  onDraft,
  saving,
  onSaving,
  onReloaded,
  onAnswered,
  onDone,
  reload,
  detail,
  onLoaded,
  onCheck,
}: ItemPanelProps & {
  readonly detail: ReviewAssignmentItemDetail
  readonly onLoaded: (now: ReviewAssignmentItemDetail) => void
  readonly onCheck: (check: ReviewCheck) => void
}) {
  const api = useApi()
  const user = useCurrentUser()
  const [problems, setProblems] = useState<Readonly<Record<string, string>>>({})
  const [refused, setRefused] = useState<string | null>(null)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (Object.keys(problems).length > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] input:not(:disabled)')?.focus()
  }, [problems])

  const recordingOf = (check: ReviewCheck) => recordingIn(detail, check)
  const verdictsOf = (check: ReviewCheck) => verdictsIn(detail, check)
  const isAskedAgain = (check: ReviewCheck) => askedAgainIn(detail, check)

  /** What the form shows for a check; one that is asked again starts without a choice. */
  const shownAnswer = (check: ReviewCheck): AnswerDraft => (isAskedAgain(check) && drafts[check.id] === undefined ? { ...answerOf(check, drafts), verdict: null } : answerOf(check, drafts))

  // The item was read again and is not what an answer not saved yet was about: the answer goes, what was written stays.
  useEffect(() => {
    if (!answering || running.current) return
    const stale = detail.checks.flatMap((check) => {
      const draft = drafts[check.id]
      return draft === undefined || draft.verdict === null || draft.about === aboutOf(detail, check) ? [] : [{ check, cleared: clearedFor(detail, check, draft) }]
    })
    if (stale.length === 0) return
    for (const { check, cleared } of stale) onDraft(check.id, cleared)
    onReloaded(detail)
    setRefused(`${CHANGED_SINCE_ANSWERED}${stale.some(({ check, cleared }) => isKept(detail, check, cleared)) ? ' Your comment is kept.' : ''}`)
    // Only when an item is read: what is typed later is about the item on the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail])

  /** Sends one answer; it stays written until it is stored. */
  const send = async (check: ReviewCheck) => {
    const { verdict, comment: typed } = answerOf(check, drafts)
    if (verdict === null) return
    const comment = typed.trim()
    const recording = recordingOf(check)
    const answer: ReviewAnswer = {
      verdict,
      ...(comment === '' ? {} : { comment }),
      ...(verdict === 'skipped' || detail.contentMarker === null ? {} : { contentMarker: detail.contentMarker }),
      ...(verdict === 'skipped' || check.subject === 'text' || recording === null ? {} : { audioVersionId: recording.audioVersionId }),
    }
    const saved = await api.reviewAssignments.answer(assignmentId, check.id, answer)
    const stored: ReviewCheck = { ...check, verdict, comment: comment || null, answeredAt: new Date().toISOString(), answeredBy: user.email }
    onCheck(stored)
    onDraft(check.id, null)
    onAnswered(saved, stored)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (running.current) return
    setRefused(null)
    // One that takes no answer any more is neither asked for nor sent, so it doesn't hold up the others.
    const open = detail.checks.filter((check) => verdictsOf(check).length > 0)
    const left = open.filter((check) => isChanged(check, drafts))
    const unanswered = (check: ReviewCheck) => check.verdict === null || isAskedAgain(check)
    // The rest can wait for another day; with nothing answered at all, the ones without an answer say so.
    const wrong = Object.fromEntries(
      (left.length > 0 ? left : open.filter(unanswered)).flatMap((check) => {
        const problem = answerProblem(shownAnswer(check))
        return problem === null ? [] : [[check.id, problem] as const]
      }),
    )
    setProblems(wrong)
    if (Object.keys(wrong).length > 0) return
    running.current = true
    onSaving(true)
    let sent = 0
    try {
      for (const check of left) {
        await send(check)
        sent += 1
      }
      onDone(detail.checks.every((check) => left.includes(check) || !unanswered(check)))
    } catch (error) {
      if (isReviewedContentChanged(error)) {
        const now = await api.reviewAssignments.item(assignmentId, detail.assetId).catch(() => null)
        // What was chosen was about the old content; what was written may still hold.
        if (now) {
          onLoaded(now)
          onReloaded(now)
          let kept = false
          for (const check of left.slice(sent)) {
            const read = now.checks.find((c) => c.id === check.id) ?? check
            const cleared = clearedFor(now, read, answerOf(check, drafts))
            onDraft(check.id, cleared)
            kept ||= isKept(now, read, cleared)
          }
          setRefused(`${CHANGED}${kept ? ' Your comment is kept.' : ''}`)
        } else {
          setRefused(CHANGED_NOT_LOADED)
        }
      } else {
        // Cancelled or given to someone else meanwhile: the page says which once it is loaded again.
        const loaded = await reload()
        setRefused(`Couldn't save the answer: ${errorMessage(error)}${loaded ? '' : " (the assignment couldn't be loaded again)"}`)
      }
    } finally {
      running.current = false
      onSaving(false)
    }
  }

  const shown = (
    <>
      {detail.deleted ? <Typography variant="body2">This item was deleted from the library.</Typography> : null}
      {detail.checks.some((check) => changedIn(detail, check)) ? (
        <Typography variant="body2">This item changed since its last review. Check it as it is now.</Typography>
      ) : detail.changedSince || detail.recordings.some((recording) => recording.changedSince) ? (
        <Typography variant="body2">This item changed since its last review in a way this checklist does not ask about. It stays marked as changed for a review that does.</Typography>
      ) : null}
      {detail.gloss ? (
        <Box sx={{ typography: 'body2' }}>
          Meaning: <ContentText lang={lang}>{detail.gloss}</ContentText>
        </Box>
      ) : null}
      {detail.imageUrl ? (
        <Box component="img" src={detail.imageUrl} alt={`Picture for ${detail.text}`} sx={{ width: 160, height: 160, maxWidth: '100%', objectFit: 'contain', border: 1, borderColor: 'divider', borderRadius: 1 }} />
      ) : null}
    </>
  )
  const player = (check: ReviewCheck): ReactNode => {
    if (check.subject === 'text') return null
    const recording = recordingOf(check)
    if (recording === null) return detail.deleted ? null : <Muted>This recording was removed.</Muted>
    if (recording.fileUrl === null) return <Muted>This recording can&apos;t be played here.</Muted>
    return (
      <Box
        component="audio"
        controls
        preload="none"
        src={recording.fileUrl}
        aria-label={`Recording of ${detail.text}${recording.label === null ? '' : `, ${recording.label}`}`}
        sx={{ width: '100%', maxWidth: 320, height: 40 }}
      />
    )
  }

  const readOnly = (check: ReviewCheck) => (
    <ClosedCheck
      key={check.id}
      question={questionOf(check, detail)}
      check={check}
      unsaved={unsavedText(check, drafts)}
      onDiscard={answering && isChanged(check, drafts) ? () => saving || onDraft(check.id, null) : null}
    >
      {player(check)}
    </ClosedCheck>
  )

  if (!answering) {
    return (
      <>
        {shown}
        {refused === null ? null : <ErrorText>{refused}</ErrorText>}
        {detail.checks.map(readOnly)}
      </>
    )
  }
  return (
    <Box component="form" ref={form} noValidate aria-label={`Checks of ${detail.text}`} onSubmit={(e: FormEvent) => void submit(e)} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2.5 }}>
      {shown}
      {detail.checks.map((check) => (verdictsOf(check).length === 0 ? (
        readOnly(check)
      ) : (
        <CheckForm
          key={check.id}
          question={questionOf(check, detail)}
          answer={shownAnswer(check)}
          saving={saving}
          verdicts={verdictsOf(check)}
          problem={problems[check.id] ?? null}
          onChange={(answer) => {
            const { [check.id]: _solved, ...others } = problems
            setProblems(others)
            const about = aboutOf(detail, check)
            // With no choice and the comment it had, nothing is written on one that is asked again.
            if (isAskedAgain(check)) onDraft(check.id, answer.verdict === null && answer.comment === (check.comment ?? '') ? null : { ...answer, about, again: true })
            else onDraft(check.id, { ...answer, about })
          }}
        >
          {player(check)}
        </CheckForm>
      )))}
      {refused === null ? null : <ErrorText>{refused}</ErrorText>}
      <Row>
        <Button type="submit" aria-disabled={saving || undefined}>
          {saving ? 'Saving…' : 'Save and next'}
        </Button>
      </Row>
    </Box>
  )
}

/** A check the reader can't answer, or can't answer any more, with what they wrote before that. */
function ClosedCheck({
  question,
  check,
  unsaved,
  onDiscard,
  children,
}: {
  readonly question: string
  readonly check: ReviewCheck
  readonly unsaved: string | null
  /** Null when nothing is lost by leaving, so there is nothing to discard. */
  readonly onDiscard: (() => void) | null
  readonly children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75 }}>
      <Typography component="h4" variant="h3" ref={heading} tabIndex={-1}>
        {question}
      </Typography>
      {children}
      <StoredAnswer check={check} />
      {unsaved === null && onDiscard === null ? null : (
        <Row>
          {/* No text when what is not saved is a comment taken out. */}
          <Muted>{unsaved === null ? 'Not saved' : `Not saved: ${unsaved}`}</Muted>
          {onDiscard === null ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Discard what is not saved: ${question}`}
              onClick={() => {
                onDiscard()
                // The button goes with what it discards.
                heading.current?.focus()
              }}
            >
              Discard
            </Button>
          )}
        </Row>
      )}
    </Box>
  )
}

function StoredAnswer({ check: { verdict, comment, answeredAt } }: { readonly check: ReviewCheck }) {
  if (verdict === null) return <Muted>Not answered yet</Muted>
  return (
    <Box sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {VERDICT_LABELS[verdict]}
      </Typography>
      {comment === null ? null : (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {comment}
        </Typography>
      )}
      <Muted>
        Answered <LocalTime value={answeredAt} />
      </Muted>
    </Box>
  )
}

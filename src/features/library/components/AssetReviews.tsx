import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { errorMessage, isNotFound, isReviewedContentChanged, REVIEW_STATES, useApi, type AssetReview, type LibraryAssetDetail, type ReviewState } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { REVIEW_LABELS, REVIEW_TONES } from '@/shared/lib/reviewLabels'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'
import { Textarea } from '@/shared/ui/textarea'
import { useToast } from '@/shared/ui/toast-context'

import { PanelSection } from './PanelSection'
import { useFormAction } from './useFormAction'

/** The API's limit for a comment. */
const MAX_COMMENT = 500

/** Git Issue 40: the item's own review state in words, and its history. Information only: the apps get the same files. */
export function AssetReviewStatus({ asset, editable, onSaved }: { readonly asset: LibraryAssetDetail; readonly editable: boolean; readonly onSaved: () => void }) {
  const { state, reviewedAt, changedSince } = asset.review
  return (
    <PanelSection title="Review status">
      <Row>
        <ReviewChip state={state} />
        {reviewedAt === null ? null : (
          <Muted>
            Set <LocalTime value={reviewedAt} />
          </Muted>
        )}
      </Row>
      {changedSince ? <Typography variant="body2">Changed since its review</Typography> : null}
      <ReviewHistory assetId={asset.id} versionId={null} contentMarker={asset.contentMarker} what={asset.text} editable={editable} onSaved={onSaved} />
    </PanelSection>
  )
}

export function ReviewChip({ state }: { readonly state: ReviewState }) {
  return <StatusChip tone={REVIEW_TONES[state]}>{REVIEW_LABELS[state]}</StatusChip>
}

export interface ReviewHistoryProps {
  readonly assetId: string
  /** The recording the entries are about; `null` for the item itself. */
  readonly versionId: string | null
  /** The item's content as it is on the panel, sent with a review of the item or of a recording of it. */
  readonly contentMarker: string | null
  /** Names the button and the form: several are on the panel. */
  readonly what: string
  /** Shows the form (editors). */
  readonly editable: boolean
  readonly onSaved: () => void
}

/** The button that opens the review history of an item or one recording, read only then, and for editors the form. */
export function ReviewHistory(props: ReviewHistoryProps) {
  const { what, editable } = props
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const id = useId()
  const label = editable ? (open ? 'Close review' : 'Review') : open ? 'Hide history' : 'Show history'
  return (
    <>
      <Row>
        <Button
          variant="outline"
          size="sm"
          aria-label={`${label}: ${what}`}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => {
            setOpen(!open)
            setOpened(true)
          }}
        >
          {label}
        </Button>
      </Row>
      {/* Once opened it stays, hidden when closed: a draft, and a save still running, are there when it opens again. */}
      {opened ? (
        <Box id={id} sx={{ display: open ? 'grid' : 'none', gap: 1.5, minWidth: 0 }}>
          <Opened {...props} open={open} />
        </Box>
      ) : null}
    </>
  )
}

function Opened({ assetId, versionId, contentMarker, what, editable, onSaved, open }: ReviewHistoryProps & { readonly open: boolean }) {
  const api = useApi()
  const history = useAsync(() => api.library.reviews(assetId), [api, assetId])
  // Read when first shown, and again each time it is opened after that.
  const shown = useRef(open)
  const { reload } = history
  useEffect(() => {
    if (open && !shown.current) reload()
    shown.current = open
  }, [open, reload])
  return (
    <>
      {editable ? (
        <ReviewForm
          assetId={assetId}
          versionId={versionId}
          contentMarker={contentMarker}
          what={what}
          onSaved={() => {
            history.reload()
            onSaved()
          }}
        />
      ) : null}
      {history.status === 'loading' ? (
        <LoadState />
      ) : history.status === 'error' ? (
        <LoadFailure message={`Couldn't load the review history: ${errorMessage(history.error)}`} onRetry={history.reload} />
      ) : (
        <>
          <Entries
            entries={history.data.items.filter((entry) => entry.audioVersionId === versionId)}
            none={history.data.total > history.data.limit ? `None among the newest ${String(history.data.limit)}` : 'No reviews yet'}
          />
          {history.data.total > history.data.limit ? (
            <Muted>{`Only the newest ${String(history.data.limit)} of ${String(history.data.total)} entries, this item’s and its recordings’, are read.`}</Muted>
          ) : null}
        </>
      )}
    </>
  )
}

function Entries({ entries, none }: { readonly entries: readonly AssetReview[]; readonly none: string }) {
  if (entries.length === 0) return <Muted>{none}</Muted>
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}>
      {entries.map((entry) => (
        <Box component="li" key={entry.id} sx={{ display: 'grid', gap: 0.5, justifyItems: 'start', minWidth: 0, overflowWrap: 'anywhere' }}>
          {entry.state === null ? <StatusChip tone="grey">Comment</StatusChip> : <ReviewChip state={entry.state} />}
          {entry.comment === null ? null : (
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {entry.comment}
            </Typography>
          )}
          <Muted>
            {entry.createdBy === null ? null : `By ${entry.createdBy}${entry.via === 'bearer' ? ' with a token' : ''}, `}
            {entry.createdBy === null && entry.via === 'bearer' ? 'With a token, ' : null}
            <LocalTime value={entry.createdAt} />
          </Muted>
        </Box>
      ))}
    </Box>
  )
}

function ReviewForm({ assetId, versionId, contentMarker, what, onSaved }: Omit<ReviewHistoryProps, 'editable'>) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [state, setState] = useState<ReviewState | ''>('')
  const [comment, setComment] = useState('')
  const [missing, setMissing] = useState<string | null>(null)
  const commentBox = useRef<HTMLTextAreaElement>(null)
  /** What the API refused was about something that is no longer there: the item or recording, or its content as read. */
  const [stale, setStale] = useState<'gone' | 'changed' | null>(null)
  const { busy, error, setError, run } = useFormAction()

  // The panel read the item again, with other content: what was said about the old one is over, and a draft was written about it.
  const [marker, setMarker] = useState(contentMarker)
  const [outdated, setOutdated] = useState(false)
  const draft = state !== '' || comment.trim() !== ''
  if (marker !== contentMarker) {
    setMarker(contentMarker)
    setStale(null)
    setOutdated(draft)
  } else if (outdated && !draft) setOutdated(false)

  const needsComment = state === 'problemFound'

  /** What was said about the last try no longer holds once a field changes. */
  const edited = () => {
    setMissing(null)
    setError(null)
    setStale(null)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = comment.trim()
    const problem = text !== '' || (state !== '' && !needsComment) ? null : state === '' ? 'Choose a state or write a comment' : 'Say what the problem is'
    setMissing(problem)
    if (problem !== null) {
      commentBox.current?.focus()
      return
    }
    const input = { ...(state === '' ? {} : { state }), ...(text === '' ? {} : { comment: text }), ...(contentMarker === null ? {} : { contentMarker }) }
    setStale(null)
    void run(async () => {
      try {
        await (versionId === null ? api.library.addReview(assetId, input) : api.library.addRecordingReview(versionId, input))
      } catch (e) {
        if (!isNotFound(e) && !isReviewedContentChanged(e)) throw e
        setStale(isNotFound(e) ? 'gone' : 'changed')
        return
      }
      // What was typed while it saved is kept for the next one.
      setState((now) => (now === state ? '' : now))
      setComment((now) => (now === comment ? '' : now))
      setOutdated(false)
      toast.show('Review saved')
      onSaved()
    })
  }

  return (
    <Box component="form" aria-label={`Review of ${what}`} noValidate onSubmit={submit} sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      <Field>
        <Label htmlFor={`${id}-state`}>State</Label>
        <NativeSelect
          id={`${id}-state`}
          value={state}
          onChange={(e) => {
            setState(REVIEW_STATES.find((s) => s === e.target.value) ?? '')
            edited()
          }}
        >
          <option value="">Comment only</option>
          {REVIEW_STATES.map((s) => (
            <option key={s} value={s}>
              {REVIEW_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <Label htmlFor={`${id}-comment`}>Comment</Label>
        <Textarea
          id={`${id}-comment`}
          ref={commentBox}
          rows={2}
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value)
            edited()
          }}
          aria-invalid={missing ? true : undefined}
          aria-required={needsComment || undefined}
          aria-describedby={missing ? `${id}-missing` : needsComment ? `${id}-needed` : undefined}
        />
        {missing ? <ErrorText id={`${id}-missing`}>{missing}</ErrorText> : needsComment ? <Muted id={`${id}-needed`}>Problem found needs a comment</Muted> : null}
      </Field>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {stale ? (
        <>
          <ErrorText>{stale === 'changed' ? 'This item changed after you opened it. Reload it and check it again.' : versionId === null ? 'This item no longer exists.' : 'This recording or its item no longer exists.'}</ErrorText>
          <Row>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // This button goes with the message; what was typed stays for the content read again.
                commentBox.current?.focus()
                setStale(null)
                onSaved()
              }}
            >
              Reload
            </Button>
          </Row>
        </>
      ) : null}
      <Row>
        <Button type="submit" size="sm" aria-disabled={busy || undefined}>
          {busy ? 'Saving…' : 'Save review'}
        </Button>
        {/* Always there, so a screen reader hears what appears in it. */}
        <Box role="status">{outdated ? <Muted>The item changed since you started this review. Check it again before you save.</Muted> : null}</Box>
      </Row>
    </Box>
  )
}

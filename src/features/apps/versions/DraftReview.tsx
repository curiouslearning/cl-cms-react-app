import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useRef, useState } from 'react'

import { ApiError, errorMessage, useApi, type App, type AppContent, type ValidationIssue } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { useToast } from '@/shared/ui/toast-context'

import { ValidationIssues } from '../components/ValidationIssues'
import { draftLine } from '../model/drafts'

// `overflowWrap` and `minWidth` let long emails and versions break at narrow widths instead of overflowing (review).
const boxSx = { border: 2, borderColor: 'warning.main', borderRadius: 1, px: 2, py: 1.5, display: 'grid', gap: 1, overflowWrap: 'anywhere', minWidth: 0 } as const

/**
 * A content's AI drafts (Git Issue 120). When the shown version is a pending draft: a "Draft, not live" banner with
 * Accept and Discard for editors and the way back to the live version. Otherwise, when the content has pending drafts:
 * a note listing each, with "View draft". Nothing an AI client wrote reaches the app without "Accept draft".
 */
export function DraftReview({
  app,
  content,
  editable,
  onView,
  onBack,
  onReviewed,
  onReload,
}: {
  readonly app: App
  readonly content: AppContent
  readonly editable: boolean
  readonly onView: (schemaRevision: number) => void
  /** Shown only when the content has a live version to go back to. */
  readonly onBack: () => void
  /** After an accept (with the draft's revision, now live) or a discard (without): the page shows the live version again. */
  readonly onReviewed: (schemaRevision?: number) => void
  /** "Reload" after a 409: the page loads what is there now (for a proposed document, its newer draft). */
  readonly onReload: () => void
}) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState<'accepting' | 'discarding' | null>(null)
  const [refused, setRefused] = useState<{ readonly message: string; readonly issues: readonly ValidationIssue[] } | null>(null)
  // A 409: the draft is no longer pending, or (a proposed document) a person's document took its name meanwhile.
  const [stale, setStale] = useState<'reviewed' | 'name-taken' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const shown = content.version

  // Both 409s are `CONFLICT`: a proposed document's name is taken when another document of its language has it.
  const nameTaken = async () => {
    if (!content.proposed) return false
    try {
      return (await api.appContents.list(app.id, content.langCode)).some((c) => c.name === content.name && c.id !== content.id)
    } catch {
      return false
    }
  }

  const run = async (kind: 'accepting' | 'discarding', action: () => Promise<void>) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(kind)
    setRefused(null)
    setStale(null)
    setError(null)
    try {
      await action()
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setRefused({ message: e.message, issues: e.issues })
      else if (e instanceof ApiError && e.status === 409) setStale((await nameTaken()) ? 'name-taken' : 'reviewed')
      else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  if (shown?.draftStatus === 'pending') {
    const draft = shown
    const accept = () =>
      run('accepting', async () => {
        await api.appContents.acceptDraft(app.id, content.id, draft.id)
        toast.show('Draft accepted: it is now the live version')
        onReviewed(draft.schemaRevision)
      })
    const discard = async () => {
      if (inFlight.current) return
      const ok = await confirm({
        title: 'Discard this draft?',
        description: 'The draft stays in the version history as discarded. The live version does not change.',
        confirmLabel: 'Discard draft',
        destructive: true,
      })
      if (!ok) return
      await run('discarding', async () => {
        await api.appContents.discardDraft(app.id, content.id, draft.id)
        toast.show('Draft discarded')
        onReviewed()
      })
    }
    return (
      <Box role="region" aria-label="Draft, not live" sx={boxSx}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Draft, not live: you are looking at a draft. Read only.
        </Typography>
        <Typography variant="body2">
          {draftLine(draft)} Written <LocalTime value={draft.createdAt} />.
        </Typography>
        {editable ? null : <Muted>An editor accepts or discards drafts.</Muted>}
        <Row>
          {editable ? (
            <>
              <Button size="sm" aria-disabled={busy !== null || undefined} onClick={busy ? undefined : () => void accept()}>
                {busy === 'accepting' ? 'Accepting…' : 'Accept draft'}
              </Button>
              <Button variant="destructive" size="sm" aria-disabled={busy !== null || undefined} onClick={busy ? undefined : () => void discard()}>
                {busy === 'discarding' ? 'Discarding…' : 'Discard draft'}
              </Button>
            </>
          ) : null}
          {content.versions.length ? (
            <Button variant="outline" size="sm" onClick={onBack}>
              Back to the live version
            </Button>
          ) : null}
        </Row>
        {refused ? <ValidationIssues message={`The draft can’t be accepted: ${refused.message}`} issues={refused.issues} /> : null}
        {stale === 'name-taken' ? (
          <ErrorText>
            This proposed document can’t be accepted: another document in this language is now named “{content.name}”. Discard
            this proposal.
          </ErrorText>
        ) : null}
        {stale === 'reviewed' ? (
          <Box role="alert" sx={{ display: 'grid', gap: 0.5 }}>
            <ErrorText>This draft is no longer waiting for review: someone reviewed it, or a newer draft replaced it.</ErrorText>
            <Row>
              <Button variant="outline" size="sm" onClick={onReload}>
                Reload
              </Button>
            </Row>
          </Box>
        ) : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
      </Box>
    )
  }

  if (!content.drafts.length) return null
  return (
    <Box role="note" aria-label="Draft waiting for review" sx={boxSx}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {content.drafts.length === 1 ? 'Draft waiting for review' : `${String(content.drafts.length)} drafts waiting for review`}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.5, typography: 'body2' }}>
        {content.drafts.map((d) => (
          <li key={d.id}>
            {draftLine(d)} Written <LocalTime value={d.createdAt} />.{' '}
            <Button variant="link" size="sm" onClick={() => onView(d.schemaRevision)} aria-label={`View the draft for ${d.schemaVersion} (revision ${String(d.schemaRevision)})`}>
              View draft
            </Button>
          </li>
        ))}
      </Box>
    </Box>
  )
}

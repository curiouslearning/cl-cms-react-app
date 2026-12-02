import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import type { RevisionListItem, RevisionState } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { ErrorText, Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip, type StatusTone } from '@/shared/ui/status-chip'

import { countsOf } from '../model/publishOutcome'
import type { RevisionHistory as History } from './useRevisionHistory'

const STATES: Readonly<Record<RevisionState, { readonly label: string; readonly tone: StatusTone }>> = {
  published: { label: 'Published', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  running: { label: 'Running', tone: 'blue' },
}

/** One revision: number, state, who, when, counts, what it rolled back to, why it failed (AC5, I6). */
function HistoryItem({ revision, live, action }: { readonly revision: RevisionListItem; readonly live: boolean; readonly action: ReactNode }) {
  const state = STATES[revision.state]
  const counts = countsOf(revision)
  return (
    <Stack component="li" direction="row" sx={{ flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, py: 1, borderTop: 1, borderColor: 'divider' }}>
      <Stack sx={{ gap: 0.25, minWidth: 0 }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
            Revision {revision.number}
          </Typography>
          <StatusChip tone={state.tone}>{state.label}</StatusChip>
          {live ? <StatusChip tone="purple">Live</StatusChip> : null}
        </Stack>
        <Typography component="p" variant="body2">
          <LocalTime value={revision.finishedAt ?? revision.startedAt} /> by {revision.startedBy}
        </Typography>
        {counts ? <Muted>{counts}</Muted> : null}
        {revision.rollbackOf !== null ? <Muted>Rollback of revision {revision.rollbackOf}</Muted> : null}
        {/* Stored history, not news: shown, not announced as an alert. */}
        {revision.error ? (
          <Typography component="p" variant="body2" sx={{ color: 'error.main' }}>
            {revision.error.message}
          </Typography>
        ) : null}
      </Stack>
      {action}
    </Stack>
  )
}

/**
 * The revision history, newest first, 20 at a time (spec 025, US2). `actionFor` adds a revision's button (rollback,
 * for editors); it returns `null` for revisions without one.
 */
export function RevisionHistory({
  history,
  liveNumber,
  actionFor,
}: {
  readonly history: History
  readonly liveNumber: number | null
  readonly actionFor: (revision: RevisionListItem) => ReactNode
}) {
  const { items, total } = history
  if (items.length === 0) {
    return (
      <Typography component="p" variant="body2">
        No revisions yet
      </Typography>
    )
  }
  return (
    <Stack sx={{ gap: 1 }}>
      <Box component="ul" aria-label="Revisions" sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {items.map((revision) => (
          <HistoryItem key={revision.number} revision={revision} live={revision.number === liveNumber} action={actionFor(revision)} />
        ))}
      </Box>
      {items.length < total ? (
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Muted>
            {items.length} of {total} revisions
          </Muted>
          <Button variant="outline" size="sm" aria-disabled={history.loadingMore || undefined} onClick={history.showMore}>
            Show more revisions
          </Button>
        </Stack>
      ) : null}
      {history.moreError ? <ErrorText>{history.moreError}</ErrorText> : null}
    </Stack>
  )
}

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { LiveRevision as LiveStatus, RevisionWarning } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'

import { countsOf, warningNote } from '../model/publishOutcome'

/** A warning stored on a revision, with what it means for app users (AC6). */
export function WarningLine({ warning }: { readonly warning: RevisionWarning }) {
  const note = warningNote(warning)
  return (
    <Box component="li" sx={{ color: 'status.amber.fg' }}>
      <span>{warning.message}</span>
      {note ? (
        <>
          {' '}
          <span>{note}</span>
        </>
      ) : null}
    </Box>
  )
}

/**
 * The live revision (AC1) and the running publish (AC4), as `GET /api/revisions/live` reports them (spec 021, US1).
 * "Check again" reads the status again; the page does not poll (D5).
 */
export function LiveRevision({ status, onCheckAgain }: { readonly status: LiveStatus; readonly onCheckAgain: () => void }) {
  const { live, running } = status
  const counts = live ? countsOf(live) : null
  return (
    <Stack sx={{ gap: 1.5 }}>
      {live ? (
        <Stack sx={{ gap: 0.5 }}>
          <Typography component="p" variant="h3">
            Revision {live.number}
          </Typography>
          {live.rollbackOf !== null ? (
            <Typography component="p" variant="body2">
              Rollback of revision {live.rollbackOf}
            </Typography>
          ) : null}
          <Typography component="p" variant="body2">
            Published <LocalTime value={live.finishedAt ?? live.startedAt} /> by {live.startedBy}
          </Typography>
          {counts ? <Muted>{counts}</Muted> : null}
          {live.warnings.length > 0 ? (
            <Box component="ul" aria-label="Warnings" sx={{ pl: 2.5, my: 0, typography: 'body2' }}>
              {live.warnings.map((warning, index) => (
                <WarningLine key={`${String(index)}:${warning.code}`} warning={warning} />
              ))}
            </Box>
          ) : null}
        </Stack>
      ) : (
        <Typography component="p" variant="body2">
          Nothing published yet
        </Typography>
      )}
      {running ? (
        <Stack
          direction="row"
          sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: 1, bgcolor: 'status.blue.bg', color: 'status.blue.fg' }}
        >
          <Typography component="p" variant="body2">
            A publish by {running.startedBy} is running (started <LocalTime value={running.startedAt} />).
          </Typography>
          <Button variant="outline" size="sm" onClick={onCheckAgain}>
            Check again
          </Button>
        </Stack>
      ) : null}
    </Stack>
  )
}

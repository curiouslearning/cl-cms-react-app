import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { Revision } from '@/shared/api'

import { publishedSummary } from '../model/publishOutcome'
import { WarningLine } from './LiveRevision'

/** The last publish's outcome on this page. */
export type PublishOutcome = { readonly kind: 'published'; readonly revision: Revision }

/** The outcome of the publish just made: success with the counts (AC2, AC6). */
export function PublishResult({ outcome }: { readonly outcome: PublishOutcome }) {
  switch (outcome.kind) {
    case 'published':
      return (
        <Stack role="status" sx={{ gap: 0.5, px: 2, py: 1.5, border: 1, borderColor: 'success.main', borderRadius: 1, typography: 'body2' }}>
          <Typography component="p" variant="body2" sx={{ fontWeight: 600 }}>
            {publishedSummary(outcome.revision)}
          </Typography>
          {outcome.revision.warnings.length > 0 ? (
            <Box component="ul" aria-label="Warnings" sx={{ pl: 2.5, my: 0 }}>
              {outcome.revision.warnings.map((warning) => (
                <WarningLine key={`${warning.code}:${warning.message}`} warning={warning} />
              ))}
            </Box>
          ) : null}
        </Stack>
      )
    default: {
      const exhaustive: never = outcome.kind
      return exhaustive
    }
  }
}

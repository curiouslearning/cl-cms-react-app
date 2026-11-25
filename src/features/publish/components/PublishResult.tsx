import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { MissingFile, Revision } from '@/shared/api'
import { Code } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'

import { publishedSummary, type FailureView } from '../model/publishOutcome'
import { WarningLine } from './LiveRevision'

/** The last publish's outcome on this page. */
export type PublishOutcome = { readonly kind: 'published'; readonly revision: Revision } | { readonly kind: 'failed'; readonly view: FailureView }

/** " (app ftm::es, language es)": the app and language a missing file belongs to, when the API sent them. */
function whose(file: MissingFile): string {
  const parts = [file.appId === null ? null : `app ${file.appId}`, file.langCode === null ? null : `language ${file.langCode}`].filter(
    (part): part is string => part !== null,
  )
  return parts.length > 0 ? ` (${parts.join(', ')})` : ''
}

function Failure({ view }: { readonly view: FailureView }) {
  return (
    <Stack role="alert" sx={{ gap: 0.75, px: 2, py: 1.5, border: 1, borderColor: 'error.main', borderRadius: 1, typography: 'body2' }}>
      <Typography component="p" variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>
        {view.headline}
        {view.since ? (
          <>
            {' '}
            Started <LocalTime value={view.since} />.
          </>
        ) : null}
      </Typography>
      {view.missing.length > 0 ? (
        <Box component="ul" aria-label="Missing files" sx={{ pl: 2.5, my: 0 }}>
          {view.missing.map((file) => (
            <li key={file.path}>
              <Code>{file.path}</Code>
              {whose(file)}
            </li>
          ))}
        </Box>
      ) : null}
      {view.next ? <Typography variant="body2">{view.next}</Typography> : null}
      {view.liveText ? (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {view.liveText}
        </Typography>
      ) : null}
    </Stack>
  )
}

/** The outcome of the publish just made: success with the counts (AC2, AC6) or the failure in plain words (AC3 to AC5). */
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
    case 'failed':
      return <Failure view={outcome.view} />
    default: {
      const exhaustive: never = outcome
      return exhaustive
    }
  }
}

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { Revision } from '@/shared/api'
import { Code } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'

import { rolledBackSummary, type MissingApp, type RollbackFailureView } from '../model/rollbackOutcome'
import { WarningLine } from './LiveRevision'

/** The last rollback's outcome on this page (spec 025). */
export type RollbackOutcome =
  | { readonly kind: 'rolled-back'; readonly revision: Revision }
  | { readonly kind: 'rollback-failed'; readonly view: RollbackFailureView }

/** " (language en)": the app's language, when the API sent it. */
const appName = (app: MissingApp) =>
  app.appId === null ? null : `${app.appId}${app.langCode === null ? '' : ` (language ${app.langCode})`}`

/** A refused rollback in plain words (I9), with the apps whose files are missing (AC6); announced as an alert. */
export function RollbackFailure({ view }: { readonly view: RollbackFailureView }) {
  return (
    <Stack role="alert" sx={{ gap: 0.75, mb: 2, px: 2, py: 1.5, border: 1, borderColor: 'error.main', borderRadius: 1, typography: 'body2' }}>
      <Typography component="p" variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>
        {view.headline}
        {view.since ? (
          <>
            {' '}
            Started <LocalTime value={view.since} />.
          </>
        ) : null}
      </Typography>
      {view.missingApps.length > 0 ? (
        <Box component="ul" aria-label="Missing apps" sx={{ pl: 2.5, my: 0 }}>
          {view.missingApps.map((app, index) => (
            <li key={`${String(index)}:${app.appId ?? ''}`}>
              {appName(app) ?? <Code>{app.files[0]}</Code>}
              {app.appId !== null ? (
                <Box component="ul" sx={{ pl: 2.5, my: 0 }}>
                  {app.files.map((path, i) => (
                    <li key={`${String(i)}:${path}`}>
                      <Code>{path}</Code>
                    </li>
                  ))}
                </Box>
              ) : null}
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

/** A rollback that succeeded, with its warnings (I10). Rendered inside the page's status region, so it is announced. */
export function RollbackSuccess({ revision }: { readonly revision: Revision }) {
  return (
    <Stack sx={{ gap: 0.5, mb: 2, px: 2, py: 1.5, border: 1, borderColor: 'success.main', borderRadius: 1, typography: 'body2' }}>
      <Typography component="p" variant="body2" sx={{ fontWeight: 600 }}>
        {rolledBackSummary(revision)}
      </Typography>
      {revision.warnings.length > 0 ? (
        <Box component="ul" aria-label="Warnings" sx={{ pl: 2.5, my: 0 }}>
          {revision.warnings.map((warning, index) => (
            <WarningLine key={`${String(index)}:${warning.code}`} warning={warning} />
          ))}
        </Box>
      ) : null}
    </Stack>
  )
}

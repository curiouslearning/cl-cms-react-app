import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import type { ValidationIssue } from '@/shared/api'

import { formatIssue } from '../model/contentRules'

/**
 * A document's problems (spec 008, US4 scenarios 11, 19): a heading message and one `path: message` line per problem,
 * announced as an alert.
 */
export function ValidationIssues({ message, issues }: { readonly message: string; readonly issues: readonly ValidationIssue[] }) {
  return (
    <Box role="alert" sx={{ border: 1, borderColor: 'error.main', borderRadius: 1, px: 2, py: 1.5 }}>
      <Typography variant="body2" color="error" sx={{ fontWeight: 600 }}>
        {message}
      </Typography>
      {issues.length ? (
        <Box component="ul" aria-label="Problems" sx={{ m: 0, mt: 0.5, pl: 2.5, maxHeight: 240, overflow: 'auto' }}>
          {issues.map((issue, i) => (
            <Typography
              component="li"
              variant="body2"
              color="error"
              // The same problem can be listed twice by a validator; the index keeps keys unique.
              key={`${String(i)}:${issue.path}`}
              sx={{ fontFamily: 'monospace', fontSize: '0.75rem', overflowWrap: 'anywhere' }}
            >
              {formatIssue(issue)}
            </Typography>
          ))}
        </Box>
      ) : null}
    </Box>
  )
}

import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useId } from 'react'

import type { Problem } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'

import { rowFor, type Row } from '../model/definition'

const SEVERITY_LABELS: Readonly<Record<Problem['severity'], string>> = {
  error: 'Error',
  'strong-warning': 'Strong warning',
  warning: 'Warning',
}

const COLORS: Readonly<Record<Problem['severity'], string>> = { error: 'error.main', 'strong-warning': 'warning.main', warning: 'text.secondary' }

/** One problem: its severity in words (not only colour), its message and where it is. */
export function ProblemText({ problem }: { readonly problem: Problem }) {
  return (
    <>
      <Typography component="span" variant="body2" sx={{ fontWeight: problem.severity === 'warning' ? 500 : 700, color: COLORS[problem.severity] }}>
        {SEVERITY_LABELS[problem.severity]}:
      </Typography>{' '}
      <Typography component="span" variant="body2">
        {problem.message}
      </Typography>
      {problem.path !== undefined ? (
        <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1, overflowWrap: 'anywhere' }}>
          {problem.path === '' ? '(the document)' : problem.path}
        </Typography>
      ) : null}
    </>
  )
}

/**
 * Every problem of the latest check, errors first (spec 013, US1 scenario 7; Clarifications): an entry whose `at`
 * names a row selects that row; the others (no row, A3) are listed only.
 */
export function ProblemSummary({
  problems,
  rows,
  onSelect,
}: {
  readonly problems: readonly Problem[]
  readonly rows: readonly Row[]
  readonly onSelect: (pointer: string) => void
}) {
  const id = useId()
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Problems</CardTitle>
      {problems.length === 0 ? (
        <Muted>The server found no problem.</Muted>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.5 }}>
          {problems.map((problem, i) => {
            const row = problem.at === undefined ? undefined : rowFor(rows, problem.at)
            return (
              <Box component="li" key={i} sx={{ borderLeft: 3, borderColor: COLORS[problem.severity], pl: 1 }}>
                {row ? (
                  <ButtonBase onClick={() => onSelect(row.pointer)} sx={{ textAlign: 'left', justifyContent: 'flex-start', display: 'block', width: '100%', borderRadius: 1, '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' } }}>
                    <ProblemText problem={problem} />
                  </ButtonBase>
                ) : (
                  <ProblemText problem={problem} />
                )}
              </Box>
            )
          })}
        </Box>
      )}
    </Card>
  )
}

/** A row's marker in the tree: how many problems of each severity it has. */
export function ProblemMarker({ problems }: { readonly problems: readonly Problem[] }) {
  const count = (severity: Problem['severity']) => problems.filter((p) => p.severity === severity).length
  const parts = (['error', 'strong-warning', 'warning'] as const)
    .map((severity) => [severity, count(severity)] as const)
    .filter(([, n]) => n > 0)
  if (!parts.length) return null
  return (
    <Box component="span" sx={{ display: 'inline-flex', gap: 0.75, ml: 'auto' }}>
      {parts.map(([severity, n]) => (
        <Typography key={severity} component="span" variant="caption" sx={{ fontWeight: 700, color: COLORS[severity] }}>
          {n} {SEVERITY_LABELS[severity].toLowerCase()}
          {n === 1 ? '' : 's'}
        </Typography>
      ))}
    </Box>
  )
}

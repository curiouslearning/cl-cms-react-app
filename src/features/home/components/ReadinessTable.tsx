import Box from '@mui/material/Box'

import { Code, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import type { ReadinessRow, ShareCell } from '../model/homeWords'

/** A share: its text, and a bar that only repeats it, so it is hidden from assistive technology. */
function Share({ cell }: { readonly cell: ShareCell }) {
  if (cell.percent === null) return <>{cell.text}</>
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box aria-hidden="true" sx={{ width: 64, height: 6, borderRadius: 3, bgcolor: 'rowDivider', overflow: 'hidden', flexShrink: 0 }}>
        <Box sx={{ width: `${String(cell.percent)}%`, height: '100%', bgcolor: 'info.main' }} />
      </Box>
      <span>{cell.text}</span>
    </Box>
  )
}

/** Language readiness (Git Issue 111, US4): where each language in setup or active stands. */
export function ReadinessTable({ rows }: { readonly rows: readonly ReadinessRow[] }) {
  return (
    <SectionCard title="Language readiness" padding="compact" action={<RouterLink to="/languages">All languages</RouterLink>}>
      {rows.length === 0 ? (
        <Box sx={{ py: 1.5 }}>
          <Muted>No language is in setup or active.</Muted>
        </Box>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Language</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Library items</TableHead>
              <TableHead>Audio linked</TableHead>
              <TableHead>UI text approved</TableHead>
              <TableHead>Apps published</TableHead>
              <TableHead>Library checks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.code}>
                <TableCell rowHeader>
                  {/* The code never breaks inside itself (the shared Code may break anywhere); the name wraps instead. */}
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, '& code': { whiteSpace: 'nowrap' } }}>
                    <RouterLink to={row.to} underline="hover">
                      {row.name}
                    </RouterLink>
                    <Code>{row.code}</Code>
                  </Box>
                </TableCell>
                <TableCell>
                  <StatusChip tone={row.status.tone}>{row.status.label}</StatusChip>
                </TableCell>
                <TableCell>{row.items}</TableCell>
                <TableCell>
                  <Share cell={row.audio} />
                </TableCell>
                <TableCell>
                  <Share cell={row.uiText} />
                </TableCell>
                <TableCell>{row.apps}</TableCell>
                <TableCell>
                  <StatusChip tone={row.checks.tone}>{row.checks.text}</StatusChip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  )
}

import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { AuditEntry, Page } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { pageCount } from '../model/auditParams'
import { actionText, noteText, OUTCOMES, recordText } from '../model/entryText'

export interface AuditTableProps {
  readonly result: Page<AuditEntry>
  readonly page: number
  readonly onPage: (page: number) => void
  /** Any filter is set: an empty result then says nothing matches, rather than that nothing is recorded. */
  readonly filtered: boolean
  readonly onClearFilters: () => void
}

/** The entries of one page, newest first, with Previous and Next (Git Issue 171). */
export function AuditTable({ result, page, onPage, filtered, onClearFilters }: AuditTableProps) {
  if (result.items.length === 0) {
    return (
      <Stack sx={{ py: 3, gap: 1, alignItems: 'flex-start' }}>
        {result.total > 0 ? (
          <>
            <Typography>{`There is no page ${String(page)}`}</Typography>
            <Button variant="outline" size="sm" onClick={() => onPage(1)}>
              First page
            </Button>
          </>
        ) : filtered ? (
          <>
            <Typography>No entries match these filters</Typography>
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          </>
        ) : (
          <Typography>Nothing recorded yet</Typography>
        )}
      </Stack>
    )
  }
  const pages = pageCount(result.total)
  return (
    <>
      <Table label="Audit log entries">
        <TableHeader>
          <TableRow>
            <TableHead>What</TableHead>
            <TableHead>Kind of record</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>When</TableHead>
            <TableHead>Outcome</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.items.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell>
                <What entry={entry} />
              </TableCell>
              <TableCell>{recordText(entry.recordType)}</TableCell>
              <TableCell>
                <Box component="span" sx={{ overflowWrap: 'anywhere' }}>
                  {entry.actor.email}
                </Box>
              </TableCell>
              <TableCell>
                <LocalTime value={entry.at} />
              </TableCell>
              <TableCell>
                <StatusChip tone={OUTCOMES[entry.outcome].tone}>{OUTCOMES[entry.outcome].label}</StatusChip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'flex-end', gap: 1, py: 1 }}>
        <Pager label="Previous" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <Typography variant="body2" color="textSecondary" component="span">{`Page ${String(page)} of ${String(pages)}`}</Typography>
        <Pager label="Next" disabled={page >= pages} onClick={() => onPage(page + 1)} />
      </Stack>
    </>
  )
}

function What({ entry }: { readonly entry: AuditEntry }) {
  const note = noteText(entry)
  return (
    <>
      <Box component="span" sx={{ display: 'block', fontWeight: 700 }}>
        {actionText(entry.kind)}
      </Box>
      {note === null ? null : (
        <Box component="span" sx={{ display: 'block', color: 'text.secondary', overflowWrap: 'anywhere', typography: entry.change ? 'mono' : 'body2' }}>
          {note}
        </Box>
      )}
    </>
  )
}

/** Stays focusable at the ends (`aria-disabled`), so focus is not lost when the last page is reached. */
function Pager({ label, disabled, onClick }: { readonly label: string; readonly disabled: boolean; readonly onClick: () => void }) {
  return (
    <MuiButton
      size="small"
      variant="outlined"
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      sx={{ '&[aria-disabled="true"]': { opacity: 0.5, cursor: 'default' } }}
    >
      {label}
    </MuiButton>
  )
}

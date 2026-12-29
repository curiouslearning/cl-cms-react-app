import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Fragment } from 'react'

import type { AuditEntry, Page } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { pageAt, pageCount } from '../model/auditParams'
import { actionText, noteText, OUTCOMES, recordText } from '../model/entryText'

export interface AuditTableProps {
  readonly result: Page<AuditEntry>
  /** The page asked for; `result` can still be the one before, while it loads. */
  readonly page: number
  /**
   * `result` is not what the address asks for yet: its rows open nothing, as an entry picked now would not be among the
   * ones that arrive (Git Issue 181).
   */
  readonly loading: boolean
  readonly onPage: (page: number) => void
  /** The way back from a page past the last. */
  readonly onFirstPage: () => void
  /** Any filter is set: an empty result then says nothing matches, rather than that nothing is recorded. */
  readonly filtered: boolean
  readonly onClearFilters: () => void
  /** The open entry's id. */
  readonly selectedId: string | null
  /** `byKeyboard` is true for Enter and Space on the row's button (a click with no pointer), false for the mouse. */
  readonly onSelect: (id: string, byKeyboard: boolean) => void
}

/** The entries of one page, newest first, with Previous and Next (Git Issue 171). */
export function AuditTable({ result, page, loading, onPage, onFirstPage, filtered, onClearFilters, selectedId, onSelect }: AuditTableProps) {
  if (result.items.length === 0) {
    return (
      <Stack sx={{ py: 3, gap: 1, alignItems: 'flex-start' }}>
        {result.total > 0 ? (
          <>
            <Typography>{`There is no page ${String(pageAt(result.offset))}`}</Typography>
            <Button variant="outline" size="sm" onClick={onFirstPage}>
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
      {/* Narrower gutters than the default 16px, so the five columns fit beside the panel on a 1280px screen. */}
      <Box
        sx={{
          '& th, & td': { px: 1 },
          ...(loading
            ? { '& tbody': { opacity: 0.5 }, '& tbody .MuiTableRow-hover:not(.Mui-selected):hover': { backgroundColor: 'transparent' } }
            : {}),
        }}
      >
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
              <TableRow key={entry.id} selected={entry.id === selectedId} onActivate={loading ? undefined : () => onSelect(entry.id, false)}>
                <TableCell>
                  <What entry={entry} selected={entry.id === selectedId} disabled={loading} onSelect={(byKeyboard) => onSelect(entry.id, byKeyboard)} />
                </TableCell>
                <TableCell>{recordText(entry.recordType)}</TableCell>
                <TableCell>
                  <Wrapping value={entry.actor.email} />
                </TableCell>
                <TableCell>
                  <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                    <LocalTime value={entry.at} />
                  </Box>
                </TableCell>
                <TableCell>
                  <StatusChip tone={OUTCOMES[entry.outcome].tone}>{OUTCOMES[entry.outcome].label}</StatusChip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'flex-end', gap: 1, py: 1 }}>
        <Pager label="Previous" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <Typography variant="body2" color="textSecondary" component="span">{`Page ${String(pageAt(result.offset))} of ${String(pages)}`}</Typography>
        <Pager label="Next" disabled={page >= pages} onClick={() => onPage(page + 1)} />
      </Stack>
    </>
  )
}

/** An email, a path or a tool's name, which wraps before `@`, `.` and `/` and after `_`, not inside a word. */
function Wrapping({ value }: { readonly value: string }) {
  return value.split(/(?=[@./])|(?<=_)/).map((part, i) => (
    <Fragment key={i}>
      {i === 0 ? null : <wbr />}
      {part}
    </Fragment>
  ))
}

interface WhatProps {
  readonly entry: AuditEntry
  readonly selected: boolean
  readonly disabled: boolean
  readonly onSelect: (byKeyboard: boolean) => void
}

/** The row's button: a row is not focusable, so the keyboard opens an entry here. It keeps focus while disabled, as `Pager`. */
function What({ entry, selected, disabled, onSelect }: WhatProps) {
  const note = noteText(entry)
  return (
    <Box
      component="button"
      type="button"
      data-audit-entry={entry.id}
      // Whole, as the places where the note may wrap would otherwise split its words for some screen readers.
      aria-label={note === null ? undefined : `${actionText(entry.kind)} ${note}`}
      aria-current={selected ? 'true' : undefined}
      aria-disabled={disabled || undefined}
      onClick={(event) => {
        if (!disabled) onSelect(event.detail === 0)
      }}
      sx={{
        all: 'unset',
        boxSizing: 'border-box',
        display: 'block',
        cursor: 'pointer',
        // Room for an operation: on a narrow screen the table scrolls sideways rather than squeeze it.
        minWidth: '9rem',
        maxWidth: '100%',
        borderRadius: 0.5,
        '&[aria-disabled="true"]': { cursor: 'default' },
        '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <Box component="span" sx={{ display: 'block', fontWeight: 700 }}>
        {actionText(entry.kind)}
      </Box>
      {note === null ? null : (
        <Box component="span" sx={{ display: 'block', color: 'text.secondary', overflowWrap: 'anywhere', typography: entry.change ? 'mono' : 'body2' }}>
          <Wrapping value={note} />
        </Box>
      )}
    </Box>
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

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, type ReactNode } from 'react'

import type { AuditChange, AuditEntry } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'

import { actionText, howText, OUTCOMES, recordText } from '../model/entryText'

export interface AuditEntryDetailProps {
  /** The open entry's id; `null` when none is. */
  readonly entryId: string | null
  /** The open entry, when it is on the page. */
  readonly entry: AuditEntry | undefined
  /** Set when an entry was opened by keyboard: focus moves to its heading. `n` tells one request from the next. */
  readonly focusRequest: { readonly id: string; readonly n: number } | null
  readonly onClear: () => void
}

/** The panel beside the entries (Git Issue 171): everything the log holds about one of them. */
export function AuditEntryDetail({ entryId, entry, focusRequest, onClear }: AuditEntryDetailProps) {
  if (entryId === null) return <Typography color="textSecondary">Select an entry to see what changed.</Typography>
  if (entry === undefined) {
    return (
      <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
        <Typography>This entry is not on this page of the log.</Typography>
        <Button variant="outline" size="sm" onClick={onClear}>
          Clear selection
        </Button>
      </Stack>
    )
  }
  return <Entry key={entry.id} entry={entry} focusRequest={focusRequest} />
}

function Entry({ entry, focusRequest }: { readonly entry: AuditEntry; readonly focusRequest: AuditEntryDetailProps['focusRequest'] }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusRequest?.id === entry.id) heading.current?.focus()
  }, [focusRequest, entry.id])
  const { change, reason, revision, rollbackOf, languages, manifests } = entry
  return (
    <Stack sx={{ gap: 2 }}>
      <Typography component="h3" variant="h2" ref={heading} tabIndex={-1}>
        {actionText(entry.kind)}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1.5 }}>
        <Fact name="Who">{entry.actor.email}</Fact>
        <Fact name="When">
          <LocalTime value={entry.at} />
        </Fact>
        <Fact name="Kind of record">{recordText(entry.recordType)}</Fact>
        <Fact name="Outcome">
          <StatusChip tone={OUTCOMES[entry.outcome].tone}>{OUTCOMES[entry.outcome].label}</StatusChip>
        </Fact>
        {reason ? <Fact name="Reason">{`${reason.message} (${reason.code})`}</Fact> : null}
        {revision === null ? null : <Fact name="Revision">{String(revision)}</Fact>}
        {rollbackOf === null ? null : <Fact name="Put back revision">{String(rollbackOf)}</Fact>}
        {languages.length === 0 ? null : (
          <Fact name="Languages">
            <Items
              items={languages.map((code) => {
                const manifest = manifests.find((m) => m.langCode === code)
                return manifest ? `${code} · manifest version ${String(manifest.version)}` : code
              })}
            />
          </Fact>
        )}
        {change ? <ChangeFacts change={change} /> : null}
      </Box>
      {change ? <Muted>The log says which records a change touched. It does not keep the values from before or after it.</Muted> : null}
    </Stack>
  )
}

function ChangeFacts({ change }: { readonly change: AuditChange }) {
  return (
    <>
      <Fact name="How">{howText(change.via)}</Fact>
      {change.tokenId === null ? null : (
        <Fact name="Token" mono>
          {change.tokenId}
        </Fact>
      )}
      <Fact name="Operation" mono>
        {change.operation}
      </Fact>
      {change.path === null ? null : (
        <Fact name="Address" mono>
          {change.path}
        </Fact>
      )}
      {change.records.length === 0 ? null : (
        <Fact name="Records" mono>
          <Items items={change.records} />
        </Fact>
      )}
      {change.status === null ? null : <Fact name="Status">{String(change.status)}</Fact>}
    </>
  )
}

function Fact({ name, mono = false, children }: { readonly name: string; readonly mono?: boolean; readonly children: ReactNode }) {
  return (
    <div>
      <Box component="dt" sx={{ typography: 'caption', color: 'text.secondary', fontWeight: 600 }}>
        {name}
      </Box>
      <Box component="dd" sx={{ m: 0, typography: mono ? 'mono' : 'body2', overflowWrap: 'anywhere' }}>
        {children}
      </Box>
    </div>
  )
}

function Items({ items }: { readonly items: readonly string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </Box>
  )
}

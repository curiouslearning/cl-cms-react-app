import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, type ReactNode } from 'react'

import { roleLabel } from '@/features/auth'
import { ROLES, useApi, type AccessChange, type AuditChange, type AuditEntry } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'

import { accessText, actionText, heldText, howText, OUTCOMES, recordText } from '../model/entryText'

/** An entry a person opened from the list. Each pick is a new object, so picking the same entry again counts. */
export interface OpenRequest {
  readonly id: string
  /** Opened with the keyboard: focus moves to the entry's heading. */
  readonly focus: boolean
  /** The panel is under the list: the heading is brought into view. */
  readonly scroll: boolean
}

export interface AuditEntryDetailProps {
  /** The open entry's id; `null` when none is. */
  readonly entryId: string | null
  /** The open entry, when it is on the page. */
  readonly entry: AuditEntry | undefined
  /** The entry a person has just opened; `null` when the open entry came from the address alone, Back and Forward included. */
  readonly opened: OpenRequest | null
  /** The entry just opened has had its focus and scroll: the pick is used up. */
  readonly onShown: () => void
  /** Closes the open entry. */
  readonly onClose: (id: string) => void
  /** Lets go of an entry that is not on the page. */
  readonly onClear: () => void
}

/** The panel beside the entries (Git Issue 171): everything the log holds about one of them. */
export function AuditEntryDetail({ entryId, entry, opened, onShown, onClose, onClear }: AuditEntryDetailProps) {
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
  return <Entry key={entry.id} entry={entry} opened={opened} onShown={onShown} onClose={() => onClose(entry.id)} />
}

interface EntryProps extends Pick<AuditEntryDetailProps, 'opened' | 'onShown'> {
  readonly entry: AuditEntry
  readonly onClose: () => void
}

function Entry({ entry, opened, onShown, onClose }: EntryProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (opened?.id !== entry.id) return
    if (opened.focus) heading.current?.focus({ preventScroll: opened.scroll })
    if (opened.scroll) heading.current?.scrollIntoView({ block: 'start' })
    onShown()
  }, [opened, entry.id, onShown])
  const { change, reason, revision, rollbackOf, languages, manifests } = entry
  return (
    <Stack sx={{ gap: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="h3" variant="h2" ref={heading} tabIndex={-1}>
          {actionText(entry.kind)}
        </Typography>
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      </Stack>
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
            <Items items={languages} />
          </Fact>
        )}
        {manifests.length === 0 ? null : (
          <Fact name="Manifests" mono>
            <Items items={manifests.map((m) => `${m.langCode} · version ${String(m.version)} · ${m.manifestId}`)} />
          </Fact>
        )}
        {entry.people?.length ? (
          <Fact name={entry.people.length === 1 ? 'Person' : 'People'}>
            <Items items={entry.people.map((person) => person.email)} />
          </Fact>
        ) : null}
        {change ? <ChangeFacts change={change} /> : null}
      </Box>
      {change ? (
        <Muted>
          {change.access
            ? 'The log keeps the role and languages shown here, and no other values from before or after this change.'
            : 'The log says which records this change touched. It does not keep the values from before or after it.'}
        </Muted>
      ) : null}
    </Stack>
  )
}

function ChangeFacts({ change }: { readonly change: AuditChange }) {
  return (
    <>
      {change.access ? <AccessFacts access={change.access} /> : null}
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

const roleName = (role: string): string => {
  const known = ROLES.find((r) => r === role)
  return known ? roleLabel(known) : role
}

/** A change of a person's access (Git Issue 178). A language shows by its code until its name is loaded, and when it has none: it may be gone. */
function AccessFacts({ access }: { readonly access: AccessChange }) {
  const api = useApi()
  const { before, after } = access
  const holdsLanguages = [before, after].some((held) => held !== null && held.reviewLanguages.length > 0)
  const languages = useAsync(() => (holdsLanguages ? api.languages.list() : Promise.resolve([])), [api, holdsLanguages])
  const language = (code: string): string => {
    const known = languages.status === 'ready' ? languages.data.find((l) => l.code === code) : undefined
    return known ? `${known.displayName} (${code})` : code
  }
  const name = { role: roleName, language }
  return (
    <>
      <Fact name="Access">{accessText(access)}</Fact>
      <Fact name="Access before">{heldText(before, name)}</Fact>
      <Fact name="Access after">{heldText(after, name)}</Fact>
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

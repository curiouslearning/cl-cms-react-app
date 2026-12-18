import Box from '@mui/material/Box'
import type { ReactNode } from 'react'

import type { GameManifest, GameManifestEntry, ManifestPart } from '@/shared/api'
import { Code, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { checkChip, partLabel, PIN_GONE_TEXT, pinIsGone, problemText, shipChip, SWITCHED_OFF_TEXT } from '../model/manifestWords'

const listSx = { listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 } as const

/** What a part's pin shows by default: its version and whether its pack is stored, that it is gone, or that nothing is pinned. */
function PinnedText({ entry, part }: { readonly entry: GameManifestEntry; readonly part: ManifestPart }) {
  if (part.pinned === null) return <>{pinIsGone(entry, part) ? PIN_GONE_TEXT : 'Nothing pinned'}</>
  return (
    <>
      {`v${String(part.pinned.version)}`}
      {part.pinned.ready ? null : (
        <>
          {' '}
          <StatusChip tone="amber">not ready</StatusChip>
        </>
      )}
    </>
  )
}

export interface GameRowControls {
  /** The pin control of one part (editors: a version select); null shows the pinned version as text. */
  readonly pin: ((entry: GameManifestEntry, part: ManifestPart) => ReactNode) | null
  /** The row's actions (editors: "Remove"); null for none. */
  readonly actions: ((entry: GameManifestEntry) => ReactNode) | null
}

/** A manifest's games in position order: pins, newer versions, whether each ships and why not, and its asset check. */
export function ManifestGames({
  manifest,
  language,
  controls,
}: {
  readonly manifest: GameManifest
  /** The manifest's language in words, for the link to its app list. */
  readonly language: string
  readonly controls: GameRowControls
}) {
  return (
    <SectionCard title="Games" padding="compact">
      {manifest.entries.length === 0 ? (
        <Box sx={{ py: 1.5 }}>
          <Muted>This manifest has no games yet.</Muted>
        </Box>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>Game</TableHead>
              <TableHead>Pinned versions</TableHead>
              <TableHead>Ships</TableHead>
              <TableHead>Asset check</TableHead>
              {controls.actions ? <TableHead>Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {manifest.entries.map((entry) => {
              const ship = shipChip(entry)
              const check = checkChip(entry.check)
              return (
                <TableRow key={entry.appKey}>
                  <TableCell>{entry.position}</TableCell>
                  <TableCell rowHeader>
                    <Box sx={{ display: 'grid', gap: 0.25 }}>
                      <span>{entry.title}</span>
                      <Code>{entry.appKey}</Code>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box component="ul" aria-label={`Pinned versions of ${entry.title}`} sx={listSx}>
                      {entry.parts.map((part) => (
                        <Box component="li" key={part.kind} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
                          <span>{partLabel(part.kind)}:</span>
                          {controls.pin ? controls.pin(entry, part) : <PinnedText entry={entry} part={part} />}
                          {part.newerAvailable && part.newest ? (
                            <StatusChip tone="blue">{`Newer version available: v${String(part.newest.version)}`}</StatusChip>
                          ) : null}
                        </Box>
                      ))}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
                      <StatusChip tone={ship.tone}>{ship.label}</StatusChip>
                      {entry.enabled ? null : (
                        <Muted>
                          {SWITCHED_OFF_TEXT}
                          {manifest.purpose === 'language' ? (
                            <>
                              {' '}
                              <RouterLink to={`/languages/${encodeURIComponent(manifest.langCode)}`}>{`${language}’s app list`}</RouterLink>
                            </>
                          ) : null}
                        </Muted>
                      )}
                      {entry.problems.length > 0 ? (
                        <Box component="ul" aria-label={`Problems of ${entry.title}`} sx={{ m: 0, pl: 2.5, typography: 'body2' }}>
                          {entry.problems.map((problem, i) => (
                            <li key={`${problem.code}-${String(i)}`}>{problemText(problem, entry)}</li>
                          ))}
                        </Box>
                      ) : null}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
                      <StatusChip tone={check.tone}>{check.label}</StatusChip>
                      {entry.check?.message ? <Muted>{entry.check.message}</Muted> : null}
                    </Box>
                  </TableCell>
                  {controls.actions ? <TableCell>{controls.actions(entry)}</TableCell> : null}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  )
}

import { Fragment, useState } from 'react'

import type { LanguageAppAssetCheck } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Code, Muted } from '@/shared/ui/layout'
import { Notice } from '@/shared/ui/notice'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { ASSET_TYPE_LABELS, CHECK_STATUS, failureText } from '../model/activityLibrary'

const items = (n: number) => `${String(n)} failing ${n === 1 ? 'item' : 'items'}`

/**
 * What the activity needs from the language's library against what it has (Git Issue #46, US4; CLT-130's per-app
 * check): per rule, its counts and status, with the failing items behind a toggle. Informs only; never blocks Publish.
 */
export function LibraryCheck({ check, langCode }: { readonly check: LanguageAppAssetCheck | null; readonly langCode: string }) {
  const [open, setOpen] = useState<string | null>(null)
  if (check === null) return <Muted>No check: the language isn’t in the languages list, or has no app for this game.</Muted>
  switch (check.status) {
    case 'check-failed':
      return (
        <Notice tone="error" role="note">
          The check couldn’t run: {check.message ?? 'no reason given'}
        </Notice>
      )
    case 'no-requirements':
      return (
        <Muted>
          {check.book === null
            ? 'The game has no requirements list in use, so nothing is checked.'
            : 'Neither the game nor this book has a requirements list in use, so nothing is checked.'}
        </Muted>
      )
    case 'complete':
    case 'warnings':
    case 'blocking':
      break
    default: {
      const exhaustive: never = check.status
      return exhaustive
    }
  }
  const overall = CHECK_STATUS[check.status]
  return (
    <>
      <StatusChip tone={overall.tone}>{overall.label}</StatusChip>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Rule</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Needed</TableHead>
            <TableHead>Matching</TableHead>
            <TableHead>Passing</TableHead>
            <TableHead>Short</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Failing items</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {check.rules.map((rule) => {
            const status = CHECK_STATUS[rule.status]
            const shown = open === rule.key
            return (
              <Fragment key={rule.key}>
                <TableRow>
                  <TableCell>
                    {rule.label}
                    {rule.note === null ? null : <Muted>{rule.note}</Muted>}
                  </TableCell>
                  <TableCell>{ASSET_TYPE_LABELS[rule.assetType]}</TableCell>
                  <TableCell>{rule.needed}</TableCell>
                  <TableCell>{rule.matching}</TableCell>
                  <TableCell>{rule.passing}</TableCell>
                  <TableCell>{rule.short}</TableCell>
                  <TableCell>
                    <StatusChip tone={status.tone}>{status.label}</StatusChip>
                  </TableCell>
                  <TableCell>
                    {rule.failing.length === 0 ? (
                      <Muted>none</Muted>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-expanded={shown}
                        // Named after its rule, so the toggles of one table tell apart (the visible text starts it).
                        aria-label={`${shown ? 'Hide' : 'Show'} ${items(rule.failing.length)}: ${rule.label}`}
                        onClick={() => setOpen(shown ? null : rule.key)}
                      >
                        {shown ? 'Hide' : 'Show'} {rule.failing.length}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
                {shown ? (
                  <TableRow>
                    <TableCell colSpan={8}>
                      {rule.failing.map((item) => (
                        <div key={item.key}>
                          <strong>
                            <ContentText lang={langCode}>{item.text}</ContentText>
                          </strong>{' '}
                          <Code>{item.key}</Code> <Muted>fails: {item.failed.map(failureText).join(', ')}</Muted>
                        </div>
                      ))}
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </>
  )
}

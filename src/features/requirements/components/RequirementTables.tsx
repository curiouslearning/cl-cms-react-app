import { Fragment, useState } from 'react'

import type { RequirementCheck, RequirementRule } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import {
  ASSET_TYPE_LABELS,
  describeChecks,
  describeFailure,
  describeFilter,
  describeNeeded,
  describeOrigin,
  STATUS_BADGES,
} from '../model/requirements'

/** Per rule: needed, matching, passing and short, with the failing items behind a toggle (piece 9). */
export function CheckResultTable({ result }: { readonly result: RequirementCheck }) {
  const [open, setOpen] = useState<string | null>(null)
  if (result.rules.length === 0) return <Muted>The list has no rules.</Muted>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Rule</TableHead>
          <TableHead>From</TableHead>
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
        {result.rules.map((rule) => (
          <Fragment key={rule.key}>
            <TableRow>
              <TableCell>
                {rule.label}
                <Muted>{rule.key}</Muted>
                {rule.note === null ? null : <Muted>{rule.note}</Muted>}
              </TableCell>
              <TableCell>{describeOrigin(rule)}</TableCell>
              <TableCell>{ASSET_TYPE_LABELS[rule.assetType]}</TableCell>
              <TableCell>
                {rule.needed}
                {rule.allMustPass ? <Muted>every item</Muted> : null}
              </TableCell>
              <TableCell>{rule.matching}</TableCell>
              <TableCell>{rule.passing}</TableCell>
              <TableCell>{rule.short}</TableCell>
              <TableCell>
                <Badge variant={STATUS_BADGES[rule.status]}>{rule.status}</Badge>
              </TableCell>
              <TableCell>
                {rule.failures.length === 0 ? (
                  <Muted>none</Muted>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={open === rule.key}
                    onClick={() => setOpen(open === rule.key ? null : rule.key)}
                  >
                    {open === rule.key ? 'Hide' : 'Show'} {rule.failures.length}
                  </Button>
                )}
              </TableCell>
            </TableRow>
            {open === rule.key ? (
              <TableRow>
                <TableCell colSpan={9}>
                  {rule.failures.map((failure) => (
                    <div key={failure.id}>
                      <strong>{failure.text}</strong>{' '}
                      <Muted>fails: {failure.failed.map((f) => describeFailure(f)).join(', ')}</Muted>
                    </div>
                  ))}
                </TableCell>
              </TableRow>
            ) : null}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  )
}

/** A list's rules, read-only. */
export function RulesTable({ rules }: { readonly rules: readonly RequirementRule[] }) {
  if (rules.length === 0) return <Muted>No rules.</Muted>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Rule</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Which items</TableHead>
          <TableHead>Needed</TableHead>
          <TableHead>Checks</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rules.map((rule) => (
          <TableRow key={rule.key}>
            <TableCell>
              {rule.label}
              <Muted>{rule.key}</Muted>
            </TableCell>
            <TableCell>{ASSET_TYPE_LABELS[rule.assetType]}</TableCell>
            <TableCell>{describeFilter(rule)}</TableCell>
            <TableCell>{describeNeeded(rule)}</TableCell>
            <TableCell>{describeChecks(rule)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

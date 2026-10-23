import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode } from 'react'

import type { Problem, SchemaChange, VersionSuggestion } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'

import { ProblemText } from './ProblemSummary'

const BUMPS: Readonly<Record<VersionSuggestion['bump'], string>> = {
  initial: 'First version',
  none: 'No change since the latest version',
  patch: 'Patch: only titles, descriptions, defaults or hints changed',
  minor: 'Minor: additions only; existing content stays valid',
  major: 'Major: breaking changes; existing content may become invalid',
}

function ChangeList({
  title,
  changes,
  onSelect,
}: {
  readonly title: string
  readonly changes: readonly SchemaChange[]
  readonly onSelect: (at: string) => void
}) {
  const id = useId()
  if (!changes.length) return null
  return (
    <Stack sx={{ gap: 0.5 }}>
      <Typography id={id} variant="body2" sx={{ fontWeight: 600 }}>
        {title} ({changes.length})
      </Typography>
      <Box component="ul" aria-labelledby={id} sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.25 }}>
        {changes.map((change, i) => {
          const text = (
            <>
              <Typography component="span" variant="body2">
                {change.message}
              </Typography>{' '}
              <Typography component="span" variant="caption" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>
                {change.path === '' ? '(the document)' : change.path}
              </Typography>
            </>
          )
          const at = change.at
          return (
            <li key={i}>
              {at === undefined ? (
                text
              ) : (
                <ButtonBase onClick={() => onSelect(at)} sx={{ textAlign: 'left', display: 'inline', borderRadius: 1, '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' } }}>
                  {text}
                </ButtonBase>
              )}
            </li>
          )
        })}
      </Box>
    </Stack>
  )
}

export interface VersionPanelProps {
  /** The version that will be saved: the admin's own, else the suggestion. */
  readonly version: string
  /** Whether the admin typed `version` (then a newer suggestion is only offered). */
  readonly typed: boolean
  readonly suggestion: VersionSuggestion | null
  readonly onVersionChange: (version: string) => void
  readonly onUseSuggested: () => void
  /** Problems without a row that are about the version (`SCHEMA_VERSION_INVALID`, `…_UNDERSTATES_CHANGE`). */
  readonly versionProblems: readonly Problem[]
  /** A save refusal about the version (taken, not greater), with its next step. */
  readonly versionError: ReactNode
  readonly canSave: boolean
  readonly saving: boolean
  readonly onSave: () => void
  /** Selects a change's row in the tree. */
  readonly onSelect: (at: string) => void
  /** The outcome of the last save, or a refusal that isn't about the version. */
  readonly outcome: ReactNode
}

/**
 * The version to save and the save itself (spec 013, US2 scenarios 1–8): the field is pre-filled with the server's
 * suggestion (compared with the latest version) until the admin types one; the bump and the breaking and additive
 * changes are listed, each selecting its row. Saving waits for a check without errors.
 */
export function VersionPanel({
  version,
  typed,
  suggestion,
  onVersionChange,
  onUseSuggested,
  versionProblems,
  versionError,
  canSave,
  saving,
  onSave,
  onSelect,
  outcome,
}: VersionPanelProps) {
  const id = useId()
  const offer = typed && suggestion !== null && suggestion.suggested !== version
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Version</CardTitle>
      <Field>
        <Label htmlFor={`${id}-version`}>Schema version</Label>
        <Row>
          <Box sx={{ width: '12rem' }}>
            <Input id={`${id}-version`} value={version} aria-describedby={`${id}-suggestion`} onChange={(event) => onVersionChange(event.target.value)} />
          </Box>
          {offer ? (
            <Button variant="outline" size="sm" onClick={onUseSuggested}>
              Use suggested {suggestion.suggested}
            </Button>
          ) : null}
        </Row>
        <Muted id={`${id}-suggestion`}>
          {suggestion === null
            ? 'The suggestion appears after the check.'
            : `${BUMPS[suggestion.bump]}. Suggested: ${suggestion.suggested}${suggestion.latest === null ? '' : ` (latest: ${suggestion.latest})`}.`}
        </Muted>
        {versionProblems.map((problem, i) => (
          <Typography key={i} variant="body2">
            <ProblemText problem={problem} />
          </Typography>
        ))}
        {versionError ? <ErrorText>{versionError}</ErrorText> : null}
      </Field>
      {suggestion ? (
        <>
          <ChangeList title="Breaking changes" changes={suggestion.breakingChanges} onSelect={onSelect} />
          <ChangeList title="Additive changes" changes={suggestion.additiveChanges} onSelect={onSelect} />
        </>
      ) : null}
      <Row>
        <Button aria-disabled={!canSave || saving || undefined} aria-describedby={canSave ? undefined : `${id}-why`} onClick={canSave && !saving ? onSave : undefined}>
          {saving ? 'Saving…' : 'Save version'}
        </Button>
        {canSave ? null : <Muted id={`${id}-why`}>Saving waits for a check without errors.</Muted>}
      </Row>
      {outcome}
    </Card>
  )
}

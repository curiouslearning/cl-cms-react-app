import Box from '@mui/material/Box'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type UiTextAuditLanguage } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Code, Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { count, noEnglishUiText, ROW_STATES, STATE_LABEL, type RowState } from '../model/uiText'

/**
 * The UI text audit (Git Issue #43, piece 2): for every language but English and retired ones, how many of the English
 * strings are missing, draft, out of date and approved. A count that needs work opens that language's strings,
 * showing those ones.
 */
export function UiTextAuditPanel({ onPick }: { readonly onPick: (code: string, state: RowState) => void }) {
  const api = useApi()
  const editable = canEdit(useCurrentUser().role)
  const audit = useAsync(() => api.uiTexts.audit(), [api])
  if (audit.status === 'loading') return <LoadState />
  if (audit.status === 'error') return <LoadFailure message={`Couldn't load the audit: ${errorMessage(audit.error)}`} onRetry={audit.reload} />
  const { total, languages } = audit.data
  if (total === 0) return <Muted>{noEnglishUiText(editable)}</Muted>
  if (languages.length === 0) return <Muted>No languages to translate into yet.</Muted>
  return (
    <>
      <Box sx={{ mb: 1 }}>
        <Muted>
          {count(total, 'English string')}. A language’s file for the app uses its approved, up-to-date translations and the English for the rest.
        </Muted>
      </Box>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Language</TableHead>
            {ROW_STATES.map((state) => (
              <TableHead key={state}>{STATE_LABEL[state]}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {languages.map((language) => (
            <TableRow key={language.languageCode}>
              <TableCell>
                {language.displayName} <Code>{language.languageCode}</Code>
              </TableCell>
              {ROW_STATES.map((state) => (
                <TableCell key={state}>
                  <Count language={language} state={state} onPick={onPick} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  )
}

interface CountProps {
  readonly language: UiTextAuditLanguage
  readonly state: RowState
  readonly onPick: (code: string, state: RowState) => void
}

/** A count; one that needs work (missing, draft, out of date) is a button to those strings. */
function Count({ language, state, onPick }: CountProps) {
  const n = language.counts[state]
  if (n === 0 || state === 'approved') return <>{n}</>
  return (
    <Button
      variant="link"
      size="sm"
      aria-label={`Show the ${count(n, `${STATE_LABEL[state].toLowerCase()} string`)} in ${language.displayName}`}
      onClick={() => onPick(language.languageCode, state)}
    >
      {n}
    </Button>
  )
}

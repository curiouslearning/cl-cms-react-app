import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import type { RevisionAppChange, RevisionChangeKind, RevisionLanguageChange, RevisionPreview as Preview } from '@/shared/api'
import { Muted } from '@/shared/ui/layout'

import { comparedToText, fieldList, languageChangeText, liveCountsText, packChangeText, problemText } from '../model/previewWords'

const listSx = { pl: 2.5, my: 0, typography: 'body2' } as const

const CHANGE_WORDS: Readonly<Record<RevisionChangeKind, string>> = { added: 'Added', dropped: 'Dropped', changed: 'Changed' }

/** One app's change: its title change, pack changes and other fields (FR-004). */
function AppChangeItem({ app }: { readonly app: RevisionAppChange }) {
  const details = [
    ...(app.titleChange ? [`Title: ${app.titleChange.from} → ${app.titleChange.to}`] : []),
    ...app.packs.map(packChangeText),
    ...(app.fields.length > 0 ? [`Also changed: ${fieldList(app.fields)}`] : []),
  ]
  return (
    <li>
      {app.title} ({app.appId}): {CHANGE_WORDS[app.change]}
      {details.length > 0 ? (
        <Box component="ul" sx={listSx}>
          {details.map((detail, index) => (
            <li key={`${String(index)}:${detail}`}>{detail}</li>
          ))}
        </Box>
      ) : null}
    </li>
  )
}

/** One language's change and its apps (FR-003). */
function LanguageChangeItem({ change }: { readonly change: RevisionLanguageChange }) {
  return (
    <li>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {change.langCode}
      </Box>
      : {languageChangeText(change)}
      {change.apps.length > 0 || change.order ? (
        <Box component="ul" sx={listSx}>
          {change.apps.map((app) => (
            <AppChangeItem key={app.appId} app={app} />
          ))}
          {change.order ? <li>New app order: {change.order.to.join(', ')}</li> : null}
        </Box>
      ) : null}
    </li>
  )
}

/**
 * Why there is nothing to publish (I1, T012): no language would be published (a publish would be refused), or nothing
 * changed. `null` when there is something to publish.
 */
function nothingText(preview: Preview): string | null {
  if (preview.anythingToPublish) return null
  return preview.summary.languageCount === 0
    ? 'Nothing to publish: no Active language has an app that can be published.'
    : 'Nothing to publish: the live revision already has the current content.'
}

/**
 * What a publish now would change (spec 025, US1, AC1): the compared revision, the changes by language, then the
 * problems that keep apps out.
 */
export function RevisionPreview({ preview }: { readonly preview: Preview }) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Muted>{comparedToText(preview.comparedTo)}</Muted>
      <Typography component="p" variant="body2">
        {nothingText(preview) ?? `A publish now: ${liveCountsText(preview.summary)}`}
      </Typography>
      {preview.changes.length > 0 ? (
        <Stack sx={{ gap: 0.5 }}>
          <Typography component="h3" variant="subtitle2">
            Changes
          </Typography>
          <Box component="ul" aria-label="Changes by language" sx={listSx}>
            {preview.changes.map((change) => (
              <LanguageChangeItem key={change.langCode} change={change} />
            ))}
          </Box>
        </Stack>
      ) : null}
      {preview.problems.length > 0 ? (
        <Stack sx={{ gap: 0.5 }}>
          <Typography component="h3" variant="subtitle2">
            Apps left out
          </Typography>
          <Box component="ul" aria-label="Problems" sx={{ ...listSx, color: 'status.amber.fg' }}>
            {preview.problems.map((p, index) => (
              <li key={`${String(index)}:${p.langCode}:${p.appId}`}>
                {p.langCode} · {p.appId}: {problemText(p.problem)}
              </li>
            ))}
          </Box>
        </Stack>
      ) : null}
    </Stack>
  )
}

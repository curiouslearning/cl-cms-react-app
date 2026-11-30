import ExtensionIcon from '@mui/icons-material/Extension'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'

import { useApi, type LanguageApp } from '@/shared/api'
import { Code, Muted } from '@/shared/ui/layout'
import { StatusChip, type StatusTone } from '@/shared/ui/status-chip'

import { packText, stateLabel, type AppStateLabel } from '../model/appRows'
import { problemText } from '../model/problemText'

const TONES: Record<AppStateLabel, StatusTone> = { Visible: 'green', Off: 'grey', 'Not published': 'amber', Removed: 'grey' }

const ICON = 40

/** The chosen language pack's icon, or a placeholder when it has none or it fails to load. */
function AppIcon({ app }: { readonly app: LanguageApp }) {
  const api = useApi()
  const [broken, setBroken] = useState(false)
  const lang = app.packs.find((p) => p.kind === 'lang')
  const tile = { width: ICON, height: ICON, borderRadius: 1, flex: 'none' }
  if (!app.hasIcon || lang === undefined || broken) {
    return (
      <Box aria-hidden sx={{ ...tile, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
        <ExtensionIcon fontSize="small" />
      </Box>
    )
  }
  return <Box component="img" src={api.content.iconUrl(lang.id)} alt="" onError={() => setBroken(true)} sx={{ ...tile, objectFit: 'cover' }} />
}

/**
 * One app of a language (spec 024 AC2): icon, title (default or edited), engine and book, the pack versions that go
 * live, its state and its problems in plain words. An off app is greyed and keeps its place (AC3).
 */
export function LanguageAppRow({ app }: { readonly app: LanguageApp }) {
  const label = stateLabel(app)
  const dimmed = app.state !== 'on'
  return (
    <Box
      component="li"
      aria-label={app.title}
      sx={{
        display: 'flex',
        gap: 1.5,
        alignItems: 'flex-start',
        py: 1.5,
        px: 1,
        borderTop: 1,
        borderColor: 'divider',
        '&:first-of-type': { borderTop: 0 },
        bgcolor: dimmed ? 'action.hover' : undefined,
      }}
    >
      <AppIcon app={app} />
      <Stack sx={{ minWidth: 0, flex: 1, gap: 0.25 }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography component="span" sx={{ fontWeight: 600, color: dimmed ? 'text.secondary' : 'text.primary' }}>
            {app.title}
          </Typography>
          <Muted>{app.isDefaultTitle ? 'Default title' : `Edited title (default: ${app.defaultTitle})`}</Muted>
          <StatusChip tone={TONES[label]}>{label}</StatusChip>
        </Stack>
        <Muted>
          Engine <Code>{app.engineSlug}</Code>
          {app.bookSlug === null ? null : (
            <>
              {' · '}Book <Code>{app.bookSlug}</Code>
            </>
          )}
          {app.packs.length > 0 ? ` · Goes live: ${packText(app)}` : null}
        </Muted>
        {app.problems.length > 0 ? (
          <Box component="ul" aria-label={`Problems of ${app.title}`} sx={{ m: 0, pl: 2.5, color: 'error.main', typography: 'body2' }}>
            {app.problems.map((problem, i) => (
              // A problem has no id; its text and place are stable for one answer.
              <li key={`${problem.code}-${String(i)}`}>{problemText(problem, app.engineSlug)}</li>
            ))}
          </Box>
        ) : null}
      </Stack>
    </Box>
  )
}

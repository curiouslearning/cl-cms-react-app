import Box from '@mui/material/Box'
import type { Ref } from 'react'
import { NavLink } from 'react-router'

import type { GameManifestSummary } from '@/shared/api'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { StatusChip } from '@/shared/ui/status-chip'

import { groupManifests } from '../model/manifestList'
import { stateLabel } from '../model/manifestStates'
import { purposeLabel } from '../model/manifestWords'

/**
 * Git Issue 116 (US1): the list panel, grouped "Language manifests" then "Other manifests". Each row is a link, so deep
 * links, Back and a new tab work; the selected one is `aria-current="page"` and marked by more than colour. The list takes
 * focus (`ref`) when the manifest beside it is deleted.
 */
export function ManifestList({ manifests, ref }: { readonly manifests: readonly GameManifestSummary[]; readonly ref?: Ref<HTMLElement> }) {
  const names = useLanguageNames()
  const nameOf = (code: string) => languageNameOf(names.status === 'ready' ? names.data : null, code)
  return (
    <Box component="nav" ref={ref} tabIndex={-1} aria-label="Manifests list" sx={{ display: 'grid', gap: 0.25 }}>
      {groupManifests(manifests).map((group) => (
        <Box key={group.label} sx={{ display: 'grid', gap: 0.25 }}>
          <Box
            component="h2"
            sx={{ m: 0, px: 1.25, pt: 1.25, pb: 0.5, typography: 'caption', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}
          >
            {group.label}
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
            {group.items.map((m) => (
              <Box component="li" key={m.id}>
                <Box
                  component={NavLink}
                  to={`/manifests/${encodeURIComponent(m.id)}`}
                  sx={{
                    display: 'grid',
                    gap: 0.25,
                    p: 1.25,
                    borderRadius: 1,
                    color: 'text.primary',
                    textDecoration: 'none',
                    typography: 'body1',
                    '&:hover': { color: 'primary.main' },
                    '&.active': { bgcolor: 'selectedRow', color: 'primary.main', boxShadow: 'inset 3px 0 0 var(--mui-palette-primary-main)' },
                  }}
                >
                  {/* Git Issue 122: the state beside the name, in words; both wrap on a narrow panel. */}
                  <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
                    <Box component="span" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
                      {m.name}
                    </Box>
                    <StatusChip tone={stateLabel(m.state).tone}>{stateLabel(m.state).label}</StatusChip>
                  </Box>
                  <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>
                    {`${nameOf(m.langCode)} · ${purposeLabel(m.purpose).label}`}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

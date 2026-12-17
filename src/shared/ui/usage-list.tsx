import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import type { Usage } from '@/shared/api'

import { contentHref } from './content-href'
import { Muted } from './layout'
import { RouterLink } from './link'

const NAMES: Readonly<Record<string, string>> = { grapheme: 'the grapheme', word: 'the word', sound: 'a sound', syllable: 'the syllable', sentence: 'the sentence' }

/**
 * Where a grapheme, sound, word, syllable or sentence is used (spec 013, US7; contract v5 §8.5): one entry per live content version (app,
 * content, language, schema version and whether it is active), linked to the content, with the paths of its
 * references and what each names. Versions of inactive schema versions are listed too: they block deleting.
 */
export function UsageList({ usages, label = 'Used in' }: { readonly usages: readonly Usage[]; readonly label?: string }) {
  if (usages.length === 0) return <Muted>Not used by any content.</Muted>
  return (
    <Box component="ul" aria-label={label} sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
      {usages.map((u) => (
        <li key={u.contentVersionId}>
          <RouterLink to={contentHref(u.appId, u.contentId, u.schemaRevision)}>{`${u.appName} — ${u.contentName} (${u.langCode})`}</RouterLink>
          <Typography component="span" variant="body2" color="textSecondary">
            {` · schema ${u.schemaVersion}${u.active ? ', active' : ', not active'}`}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {u.references.map((r) => (
              <Typography component="li" variant="body2" key={`${r.path}:${r.id}`} sx={{ overflowWrap: 'anywhere' }}>
                {r.path} ({NAMES[r.type] ?? r.type})
              </Typography>
            ))}
          </Box>
        </li>
      ))}
    </Box>
  )
}

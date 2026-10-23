import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, type Ref } from 'react'

import { errorMessage, useApi, type ReferenceKind, type Usage } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'

import { Card, CardTitle } from './card'
import { ErrorText, Muted } from './layout'
import { RouterLink } from './link'
import { LoadState } from './page'

const NAMES: Readonly<Record<ReferenceKind, string>> = { grapheme: 'the grapheme', word: 'the word', sound: 'a sound' }

/** A content's page at the schema revision of the version that uses the item (the content page's `?schemaRevision=`). */
const contentHref = (u: Usage) =>
  `/apps/${encodeURIComponent(u.appId)}/contents/${encodeURIComponent(u.contentId)}?schemaRevision=${String(u.schemaRevision)}`

/**
 * Where a grapheme, sound or word is used (spec 013, US7; contract v5 §8.5): one entry per live content version (app,
 * content, language, schema version and whether it is active), linked to the content, with the paths of its
 * references and what each names. Versions of inactive schema versions are listed too: they block deleting.
 */
export function UsageList({ usages, label = 'Used in' }: { readonly usages: readonly Usage[]; readonly label?: string }) {
  if (usages.length === 0) return <Muted>Not used by any content.</Muted>
  return (
    <Box component="ul" aria-label={label} sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
      {usages.map((u) => (
        <li key={u.contentVersionId}>
          <RouterLink to={contentHref(u)}>{`${u.appName} — ${u.contentName} (${u.langCode})`}</RouterLink>
          <Typography component="span" variant="body2" color="textSecondary">
            {` · schema ${u.schemaVersion}${u.active ? ', active' : ', not active'}`}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {u.references.map((r) => (
              <Typography component="li" variant="body2" key={`${r.path}:${r.id}`} sx={{ overflowWrap: 'anywhere' }}>
                {r.path} ({NAMES[r.type]})
              </Typography>
            ))}
          </Box>
        </li>
      ))}
    </Box>
  )
}

/** A "Used in" card for a grapheme (with its sounds) or a word; `headingRef` lets a refused delete move focus to it. */
export function UsedIn({ of, headingRef }: { readonly of: { readonly kind: 'grapheme' | 'word'; readonly id: string }; readonly headingRef?: Ref<HTMLHeadingElement> }) {
  const id = useId()
  const api = useApi()
  const { kind, id: itemId } = of
  const usages = useAsync(() => (kind === 'word' ? api.words.usages(itemId) : api.graphemes.usages(itemId)), [api, kind, itemId])
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`} ref={headingRef} tabIndex={-1}>
        Used in
      </CardTitle>
      {usages.status === 'ready' ? (
        <UsageList usages={usages.data} />
      ) : usages.status === 'error' ? (
        <ErrorText>Couldn’t load where it is used: {errorMessage(usages.error)}</ErrorText>
      ) : (
        <LoadState />
      )}
    </Card>
  )
}

import Box from '@mui/material/Box'

import { errorMessage, useApi, type GameManifest } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { assetTypeText, deliveredAssets } from '../model/deliveredAssets'

/**
 * Git Issue 116 (US4): the design's "Language library assets delivered", as far as the API gives it
 * (`GET /api/languages/{code}/assets`): the language's asset set (what its games that ship need and its live content
 * points at) by type, what this manifest's games are short of, and which of its games that answer checks. A language
 * with no asset set gets that one line. A failure here leaves the games on screen.
 */
export function LanguageAssetsCard({ manifest, language }: { readonly manifest: GameManifest; readonly language: string }) {
  const api = useApi()
  // Read again at each version: a game switched, added or removed changes what is checked.
  const result = useAsync(() => api.requirements.languageAssets(manifest.langCode), [api, manifest.langCode, manifest.version])
  return (
    <SectionCard title="Language library assets delivered" sx={{ mb: 0 }}>
      {result.status === 'loading' ? (
        <LoadState />
      ) : result.status === 'error' ? (
        <LoadFailure
          message={`Couldn't load the language's assets: ${errorMessage(result.error)}`}
          onRetry={result.reload}
          retryLabel="Try again: load the language's assets"
        />
      ) : (
        <Delivered manifest={manifest} language={language} assets={result.data} />
      )}
    </SectionCard>
  )
}

function Delivered({ manifest, language, assets }: { readonly manifest: GameManifest; readonly language: string; readonly assets: Parameters<typeof deliveredAssets>[0] }) {
  const { counts, missing, checked, unchecked } = deliveredAssets(assets, manifest.entries)
  // No item and no game checked: the language has no asset set, and that is all there is to say.
  if (counts.length === 0 && assets.apps.length === 0) return <Muted>{`${language} has no asset set yet.`}</Muted>
  const games = (n: number) => (n === 1 ? '1 game' : `${String(n)} games`)
  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <Muted>{`The library items that ${language}’s games that ship need and its live content uses, counted for the language, not for this manifest alone.`}</Muted>
      {counts.length === 0 ? (
        <Muted>{`${language}’s asset set has no library items yet.`}</Muted>
      ) : (
        <Box
          component="ul"
          aria-label="Library items by type"
          sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}
        >
          {counts.map((c) => (
            <Box component="li" key={c.type} sx={{ border: 1, borderColor: 'rowDivider', borderRadius: 1, p: 1.5, display: 'grid', gap: 0.5 }}>
              <Box component="span" sx={{ typography: 'body2', color: 'text.secondary' }}>
                {c.label}
              </Box>
              <Box component="span" sx={{ typography: 'h5' }}>
                {c.count}
              </Box>
            </Box>
          ))}
        </Box>
      )}
      {missing.length > 0 ? (
        <Box component="ul" aria-label="What is missing" sx={{ m: 0, pl: 2.5, typography: 'body2', color: 'error.main', display: 'grid', gap: 0.5 }}>
          {missing.map((m, i) => (
            <li key={`${m.game}-${m.rule}-${String(i)}`}>
              {`${m.game}: ${m.rule} — ${String(m.short)} short (${String(m.matching)} of ${String(m.needed)} ${assetTypeText(m.type)})`}
            </li>
          ))}
        </Box>
      ) : checked > 0 ? (
        <Muted>{`Nothing is missing for the ${games(checked)} checked.`}</Muted>
      ) : null}
      {manifest.entries.length === 0 ? null : unchecked === 0 ? (
        <Muted>Every game of this manifest is checked.</Muted>
      ) : checked === 0 ? (
        <Muted>{`None of this manifest’s games is checked: each is switched off, or not among the games ${language} ships.`}</Muted>
      ) : (
        <Muted>
          {unchecked === 1
            ? `1 game of this manifest is not checked: it is switched off, or not among the games ${language} ships.`
            : `${games(unchecked)} of this manifest are not checked: each is switched off, or not among the games ${language} ships.`}
        </Muted>
      )}
    </Box>
  )
}

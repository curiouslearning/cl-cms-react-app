import Box from '@mui/material/Box'
import { Link, useParams } from 'react-router'

import { errorMessage, isNotFound, useApi, type GameManifest } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { crossCheckCount, crossCheckText, personText, purposeLabel } from '../model/manifestWords'
import { ManifestGames } from './ManifestGames'

const BACK = (
  <Button asChild variant="outline">
    <Link to="/manifests">All manifests</Link>
  </Button>
)

/**
 * Git Issue 123 (R-52, R-53): one manifest with its games, each part's pinned version, the newer versions, whether each
 * game ships and its asset check.
 */
export function ManifestPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const result = useAsync(() => api.gameManifests.get(id), [api, id])

  if (result.status === 'loading') {
    return (
      <>
        <PageHeader title="Manifest" actions={BACK} />
        <LoadState />
      </>
    )
  }
  if (result.status === 'error') {
    return (
      <>
        <PageHeader title="Manifest" actions={BACK} />
        {isNotFound(result.error) ? (
          // Gone, or never was: trying again can't help.
          <Muted>
            This manifest doesn't exist. <RouterLink to="/manifests">All manifests</RouterLink>
          </Muted>
        ) : (
          <LoadFailure
            message={`Couldn't load the manifest: ${errorMessage(result.error)}`}
            onRetry={result.reload}
            retryLabel="Try again: load the manifest"
          />
        )}
      </>
    )
  }
  return <ManifestView manifest={result.data} />
}

function ManifestView({ manifest }: { readonly manifest: GameManifest }) {
  const names = useLanguageNames()
  const language = languageNameOf(names.status === 'ready' ? names.data : null, manifest.langCode)
  const purpose = purposeLabel(manifest.purpose)
  const shortChecks = crossCheckText(crossCheckCount(manifest.entries))
  return (
    <>
      <PageHeader
        title={manifest.name}
        description={
          <>
            {`${language} (${manifest.langCode}) · ${purpose.label} · Version ${String(manifest.version)}, changed `}
            <LocalTime value={manifest.updatedAt} /> {`by ${personText(manifest.updatedBy)}`}
          </>
        }
        actions={BACK}
      />
      <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
        {manifest.description ? <Muted>{manifest.description}</Muted> : null}
        <Notice tone="info" role="note">
          {manifest.purpose === 'language' ? (
            <>
              This is {language}&apos;s language manifest: the next Publish ships its games that ship, with the versions pinned
              here. <RouterLink to="/publish">Go to Publish</RouterLink>
            </>
          ) : (
            <>This manifest is not published: only a language&apos;s language manifest is.</>
          )}
        </Notice>
        {shortChecks ? (
          <Notice tone="error" role="note">
            {shortChecks}{' '}
            <RouterLink to={`/inventory/requirements/language-assets?language=${encodeURIComponent(manifest.langCode)}`}>
              See the language assets
            </RouterLink>
          </Notice>
        ) : null}
      </Box>
      <ManifestGames manifest={manifest} controls={{ pin: null, actions: null }} />
    </>
  )
}

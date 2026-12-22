import { useState } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ReserveCoreCard, ReserveEngineCard } from './ReserveCards'
import { CoreUploadCard, EngineUploadCard, LanguagePackCard } from './UploadCards'

export function UploadPage() {
  const api = useApi()
  const user = useCurrentUser()
  const result = useAsync(async () => {
    const [engines, cores, languages] = await Promise.all([api.slugs.engines(), api.slugs.cores(), loadPickableLanguages(api)])
    return { engines, cores, languages }
  }, [api])
  // Selections shared between cards: reserving a slug preselects it in the matching upload form.
  const [engineUpload, setEngineUpload] = useState('')
  const [coreUpload, setCoreUpload] = useState({ engineSlug: '', slug: '' })

  return (
    <>
      <PageHeader title="Upload content" />
      {result.status === 'ready' ? (
        <>
          <ReserveEngineCard
            onReserved={(slug) => {
              setEngineUpload(slug)
              result.reload()
            }}
          />
          <ReserveCoreCard
            engines={result.data.engines}
            onReserved={(engineSlug, slug) => {
              setCoreUpload({ engineSlug, slug })
              result.reload()
            }}
          />
          {/* Git Issue 83 (restated 22 Dec 2026): the API refuses a contributor's session, not tokens; contributors reserve slugs. */}
          {canEdit(user.role) ? (
            <>
              <EngineUploadCard engines={result.data.engines} selected={engineUpload} onSelect={setEngineUpload} onUploaded={result.reload} />
              <CoreUploadCard engines={result.data.engines} cores={result.data.cores} selected={coreUpload} onSelect={setCoreUpload} onUploaded={result.reload} />
              <LanguagePackCard engines={result.data.engines} cores={result.data.cores} languages={result.data.languages} onUploaded={result.reload} />
            </>
          ) : (
            <Notice tone="info" role="note">
              Signed in, only an editor or an admin uploads a ZIP here. Contributors reserve slugs here, and an upload token still uploads through the API.
            </Notice>
          )}
        </>
      ) : result.status === 'error' ? (
        <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the upload forms" />
      ) : (
        <LoadState />
      )}
    </>
  )
}

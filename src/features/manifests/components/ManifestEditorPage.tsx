import { useParams } from 'react-router'

import { errorMessage, isNotFound, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadLanguageNames } from '@/shared/hooks/useLanguageNames'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ManifestEditor } from './ManifestEditor'

/** Loads what the editor needs for `/manifests/new` or `/manifests/:id`. */
export function ManifestEditorPage() {
  const { id } = useParams()
  const api = useApi()
  const result = useAsync(async () => {
    const [languages, languageNames, items, detail] = await Promise.all([
      loadPickableLanguages(api),
      loadLanguageNames(api),
      api.content.inventory(),
      id === undefined ? Promise.resolve(null) : api.manifests.get(id),
    ])
    return { languages, languageNames, items, detail }
  }, [api, id])

  if (result.status === 'error' && isNotFound(result.error)) {
    return (
      <>
        <PageHeader title="Manifests" />
        <Card>
          <CardTitle>Manifest not found</CardTitle>
          <Muted>There is no manifest with the id "{id}".</Muted>
          <RouterLink to="/manifests">Back to manifests</RouterLink>
        </Card>
      </>
    )
  }
  if (result.status !== 'ready') {
    return (
      <>
        <PageHeader title="Manifests" />
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      </>
    )
  }
  return (
    <ManifestEditor
      key={id ?? '__new__'}
      detail={result.data.detail}
      languages={result.data.languages}
      languageNames={result.data.languageNames}
      items={result.data.items}
    />
  )
}

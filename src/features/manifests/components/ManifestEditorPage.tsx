import { Link, useParams } from 'react-router'

import { errorMessage, isNotFound, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card, CardTitle } from '@/shared/ui/card'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ManifestEditor } from './ManifestEditor'

/** Loads what the editor needs for `/manifests/new` or `/manifests/:id`. */
export function ManifestEditorPage() {
  const { id } = useParams()
  const api = useApi()
  const result = useAsync(async () => {
    const [languages, items, detail] = await Promise.all([
      api.languages.list(),
      api.content.inventory(),
      id === undefined ? Promise.resolve(null) : api.manifests.get(id),
    ])
    return { languages, items, detail }
  }, [api, id])

  if (result.status === 'error' && isNotFound(result.error)) {
    return (
      <>
        <PageHeader title="Manifests" />
        <Card>
          <CardTitle>Manifest not found</CardTitle>
          <p className="text-muted-foreground text-sm">There is no manifest with the id "{id}".</p>
          <Link to="/manifests" className="text-primary text-sm underline underline-offset-4">
            Back to manifests
          </Link>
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
      items={result.data.items}
    />
  )
}

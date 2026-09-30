import { useMemo } from 'react'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { buildTree } from '../model/buildTree'
import { InventoryTree } from './InventoryTree'

export function InventoryPage() {
  const api = useApi()
  const result = useAsync(() => api.content.inventory(), [api])
  const tree = useMemo(() => (result.status === 'ready' ? buildTree(result.data) : []), [result])

  return (
    <>
      <PageHeader title="Inventory" />
      {result.status === 'ready' ? (
        tree.length === 0 ? (
          <p className="text-muted-foreground text-sm">No content yet.</p>
        ) : (
          <InventoryTree engines={tree} />
        )
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
    </>
  )
}

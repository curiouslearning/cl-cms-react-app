import { useMemo } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { buildTree } from '../model/buildTree'
import { ChannelButton } from './ChannelButton'
import { InventoryTree } from './InventoryTree'
import { ItemLine } from './ItemLine'
import { useChannelActions } from './useChannelActions'

export function InventoryPage() {
  const api = useApi()
  const user = useCurrentUser()
  const staff = canEdit(user.role)
  const result = useAsync(() => api.content.inventory(), [api])
  const tree = useMemo(() => (result.status === 'ready' ? buildTree(result.data) : []), [result])
  const channel = useChannelActions(result.reload)

  return (
    <>
      <PageHeader title="Inventory" />
      {result.status === 'ready' ? (
        tree.length === 0 ? (
          <p className="text-muted-foreground text-sm">No content yet.</p>
        ) : (
          <InventoryTree
            engines={tree}
            renderItem={(item, label) => (
              <ItemLine
                item={item}
                label={label}
                {...(staff ? { channel: <ChannelButton item={item} label={label} onToggle={(i) => void channel.toggle(i)} /> } : {})}
              />
            )}
          />
        )
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
    </>
  )
}

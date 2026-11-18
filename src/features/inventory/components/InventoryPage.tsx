import { useMemo, useState } from 'react'
import { Link as RouterDomLink } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { PreviewDialog } from '@/features/preview'
import { errorMessage, useApi, type InventoryItem, type Orientation } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { buildTree } from '../model/buildTree'
import { ChannelButton } from './ChannelButton'
import { InventoryTree } from './InventoryTree'
import { ItemLine } from './ItemLine'
import { NotesDialog } from './NotesDialog'
import { OrientationControl } from './OrientationControl'
import { PreviewThumb } from './PreviewThumb'
import { useChannelActions } from './useChannelActions'

export function InventoryPage() {
  const api = useApi()
  const user = useCurrentUser()
  const toast = useToast()
  const staff = canEdit(user.role)
  const result = useAsync(async () => {
    const [items, engines] = await Promise.all([api.content.inventory(), api.content.engines()])
    return { items, engines }
  }, [api])
  const tree = useMemo(() => (result.status === 'ready' ? buildTree(result.data.items) : []), [result])
  const channel = useChannelActions(result.reload)
  const [notesItem, setNotesItem] = useState<InventoryItem | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)

  const orientationOf = (slug: string): Orientation =>
    (result.status === 'ready' ? result.data.engines.find((e) => e.slug === slug)?.orientation : undefined) ?? 'portrait'

  const setOrientation = async (slug: string, orientation: Orientation) => {
    try {
      const saved = await api.content.setOrientation(slug, orientation)
      result.setData((d) => ({ ...d, engines: d.engines.map((e) => (e.slug === slug ? { ...e, orientation: saved } : e)) }))
      toast.show(`Orientation set to ${saved}`)
    } catch (e) {
      toast.show(`Failed: ${errorMessage(e)}`, 'error')
    }
  }

  const notesSaved = (itemId: string, versionNotes: string) =>
    result.setData((d) => ({ ...d, items: d.items.map((i) => (i.id === itemId ? { ...i, versionNotes } : i)) }))

  return (
    <>
      <PageHeader
        title="Content versions"
        actions={
          // POC (CLT-129): what each game needs from a language library.
          <Button asChild variant="outline" size="sm">
            <RouterDomLink to="/inventory/requirements">Asset requirements</RouterDomLink>
          </Button>
        }
      />
      {result.status === 'ready' ? (
        tree.length === 0 ? (
          <Muted>No content yet.</Muted>
        ) : (
          <InventoryTree
            engines={tree}
            renderOrientation={(engine) => (
              <OrientationControl
                engineTitle={engine.title}
                value={orientationOf(engine.slug)}
                {...(staff ? { onChange: (o: Orientation) => void setOrientation(engine.slug, o) } : {})}
              />
            )}
            renderItem={(item, label) => (
              <ItemLine
                item={item}
                label={label}
                {...(item.kind === 'lang'
                  ? {
                      thumbnail: (
                        <PreviewThumb item={item} label={label} iconUrl={api.content.iconUrl(item.id)} onPreview={(i) => setPreviewId(i.id)} />
                      ),
                    }
                  : {})}
                {...(staff
                  ? {
                      channel: <ChannelButton item={item} label={label} onToggle={(i) => void channel.toggle(i)} />,
                      onEditNotes: setNotesItem,
                    }
                  : {})}
              />
            )}
          />
        )
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
      <NotesDialog item={notesItem} onClose={() => setNotesItem(null)} onSaved={notesSaved} />
      <PreviewDialog itemId={previewId} onClose={() => setPreviewId(null)} />
    </>
  )
}

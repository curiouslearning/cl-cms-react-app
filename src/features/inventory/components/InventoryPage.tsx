import Stack from '@mui/material/Stack'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterDomLink } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { PreviewDialog } from '@/features/preview'
import { errorMessage, useApi, type InventoryItem, type Orientation } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { buildTree } from '../model/buildTree'
import { newestVersionIds } from '../model/newestVersions'
import { CacheableControl } from './CacheableControl'
import { InventoryTree } from './InventoryTree'
import { ItemLine } from './ItemLine'
import { NotesDialog } from './NotesDialog'
import { OrientationControl } from './OrientationControl'
import { PreviewThumb } from './PreviewThumb'
import { useDeleteVersion } from './useDeleteVersion'

/** Where focus may go after the version line `opener` sits in is deleted, nearest first (T013). */
function focusTargets(opener: HTMLElement | null): HTMLElement[] {
  const targets: HTMLElement[] = []
  const list = opener?.closest('ul')
  if (list instanceof HTMLElement) targets.push(list)
  for (let group = opener?.closest('details'); group; group = group.parentElement?.closest('details')) {
    const summary = group.querySelector<HTMLElement>(':scope > summary')
    if (summary) targets.push(summary)
  }
  return targets
}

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
  // Manifest v2 (spec 023): no promote/demote; the newest version of each slot goes live on the next Publish.
  const newest = useMemo(() => (result.status === 'ready' ? newestVersionIds(result.data.items) : new Set<string>()), [result])
  // T013: drop a deleted version in place (a reload re-mounts the tree, closing books and losing focus), then move
  // focus from the gone button to the nearest thing still there: its list, else its book's summary, else its engine's
  // (a book with no version left leaves the tree).
  const deleteOpener = useRef<HTMLElement | null>(null)
  const focusAfterDelete = useRef<readonly HTMLElement[]>([])
  const deleteVersion = useDeleteVersion((deleted) => {
    focusAfterDelete.current = focusTargets(deleteOpener.current)
    result.setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== deleted.id) }))
  })
  useEffect(() => {
    const targets = focusAfterDelete.current
    focusAfterDelete.current = []
    targets.find((t) => t.isConnected)?.focus()
  }, [result])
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

  const cacheableOf = (slug: string): boolean =>
    (result.status === 'ready' ? result.data.engines.find((e) => e.slug === slug)?.cacheable : undefined) ?? true

  // Spec 023 (US3): one save at a time per engine; the switch shows the saved value, or the old one after a failure.
  const [savingCacheable, setSavingCacheable] = useState<ReadonlySet<string>>(new Set())
  const setCacheable = async (slug: string, title: string, cacheable: boolean) => {
    if (savingCacheable.has(slug)) return
    setSavingCacheable((s) => new Set(s).add(slug))
    try {
      const saved = await api.content.setCacheable(slug, cacheable)
      result.setData((d) => ({ ...d, engines: d.engines.map((e) => (e.slug === slug ? { ...e, cacheable: saved } : e)) }))
      toast.show(saved ? `${title} can now be played offline` : `${title} can no longer be played offline`)
    } catch (e) {
      toast.show(`Failed: ${errorMessage(e)}`, 'error')
    } finally {
      setSavingCacheable((s) => {
        const next = new Set(s)
        next.delete(slug)
        return next
      })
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
              <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                <OrientationControl
                  engineTitle={engine.title}
                  value={orientationOf(engine.slug)}
                  {...(staff ? { onChange: (o: Orientation) => void setOrientation(engine.slug, o) } : {})}
                />
                <CacheableControl
                  engineTitle={engine.title}
                  value={cacheableOf(engine.slug)}
                  busy={savingCacheable.has(engine.slug)}
                  {...(staff ? { onChange: (c: boolean) => void setCacheable(engine.slug, engine.title, c) } : {})}
                />
              </Stack>
            )}
            renderItem={(item, label) => (
              <ItemLine
                item={item}
                label={label}
                newest={newest.has(item.id)}
                {...(item.kind === 'lang'
                  ? {
                      thumbnail: (
                        <PreviewThumb item={item} label={label} iconUrl={api.content.iconUrl(item.id)} onPreview={(i) => setPreviewId(i.id)} />
                      ),
                    }
                  : {})}
                {...(staff ? { onEditNotes: setNotesItem, onDelete: (i: InventoryItem, opener: HTMLElement) => {
                        deleteOpener.current = opener
                        void deleteVersion(i, label)
                      }, } : {})}
              />
            )}
          />
        )
      ) : result.status === 'error' ? (
        <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the content versions" />
      ) : (
        <LoadState />
      )}
      <NotesDialog item={notesItem} onClose={() => setNotesItem(null)} onSaved={notesSaved} />
      <PreviewDialog itemId={previewId} onClose={() => setPreviewId(null)} />
    </>
  )
}

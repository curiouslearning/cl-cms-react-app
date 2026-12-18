import Box from '@mui/material/Box'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isNotFound, useApi, type AvailableGame, type GameManifest, type GameManifestEntry, type InventoryItem, type ManifestPart } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { crossCheckCount, crossCheckText, partLabel, personText, purposeLabel } from '../model/manifestWords'
import { versionsOfPart } from '../model/pinVersions'
import { AddGame } from './AddGame'
import { ManifestGames, type GameRowControls } from './ManifestGames'
import { PinSelect } from './PinSelect'

const CHANGED = 'Someone else changed this manifest. It was loaded again, so check it and try again.'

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
  return <ManifestView manifest={result.data} onChanged={(m) => result.setData(() => m)} reload={result.reload} />
}

function ManifestView({
  manifest,
  onChanged,
  reload,
}: {
  readonly manifest: GameManifest
  /** Shows the manifest a write answered. */
  readonly onChanged: (manifest: GameManifest) => void
  /** Reads the manifest again (after `MANIFEST_CHANGED`). */
  readonly reload: () => Promise<void>
}) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const editable = canEdit(user.role)
  // The versions a pin may move to, read for editors only (research R2).
  const versions = useAsync(() => (editable ? api.content.inventory() : Promise.resolve([])), [api, editable])
  // One write at a time: a second while one runs does nothing.
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const names = useLanguageNames()
  const language = languageNameOf(names.status === 'ready' ? names.data : null, manifest.langCode)
  const purpose = purposeLabel(manifest.purpose)
  const shortChecks = crossCheckText(crossCheckCount(manifest.entries))

  /**
   * Runs one write with the shown version (`expectedVersion`) and shows the manifest it answers. A stale version reads
   * the manifest again with a message; any other refusal shows the API's reason (FR-006).
   */
  const write = async (what: string, done: string, run: (expectedVersion: number) => Promise<GameManifest>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      onChanged(await run(manifest.version))
      toast.show(done)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'MANIFEST_CHANGED') {
        toast.show(CHANGED, 'error')
        // The versions to pin may have changed too. Busy until the new copies are in, so no change is made against the old one.
        await Promise.all([reload(), versions.reload()])
      } else if (error instanceof ApiError && error.code === 'PACK_NOT_READY') {
        // The versions list can't tell which packs are stored, so one that isn't is offered and refused here.
        toast.show(`Couldn't ${what}: that version's files are not stored yet. Nothing was changed.`, 'error')
      } else {
        toast.show(`Couldn't ${what}: ${errorMessage(error)}`, 'error')
      }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const movePin = async (entry: GameManifestEntry, part: ManifestPart, item: InventoryItem) => {
    if (running.current) return
    const from = part.pinned === null ? 'nothing pinned' : `v${String(part.pinned.version)}`
    const to = `v${String(item.version)}`
    const ships = manifest.purpose === 'language' ? `The next Publish ships ${to} in ${language}.` : 'This manifest is not published.'
    const ok = await confirm({
      title: `Move the pin of ${entry.title}?`,
      description: `${partLabel(part.kind)} goes from ${from} to ${to}. ${ships}`,
      confirmLabel: 'Move pin',
    })
    if (!ok) return
    await write('move the pin', `Pin moved to ${to}`, (expectedVersion) =>
      api.gameManifests.pin(manifest.id, entry.appKey, part.kind, item.id, expectedVersion),
    )
  }

  const addGame = (game: AvailableGame) =>
    write('add the game', 'Game added', (expectedVersion) => api.gameManifests.addEntry(manifest.id, game.appKey, expectedVersion))

  const removeGame = async (entry: GameManifestEntry) => {
    if (running.current) return
    const ok = await confirm({
      title: `Remove ${entry.title} from ${manifest.name}?`,
      description: 'Its pins are dropped. The game stays on Apps and can be added again.',
      confirmLabel: 'Remove',
      destructive: true,
    })
    if (!ok) return
    await write('remove the game', 'Game removed', (expectedVersion) => api.gameManifests.removeEntry(manifest.id, entry.appKey, expectedVersion))
  }

  const controls: GameRowControls = {
    pin:
      editable && versions.status === 'ready'
        ? (entry, part) => (
            <PinSelect
              entry={entry}
              part={part}
              versions={versionsOfPart(versions.data, entry, part.kind, manifest.langCode)}
              busy={busy}
              onChoose={(item) => void movePin(entry, part, item)}
            />
          )
        : null,
    actions: editable
      ? (entry) => (
          <Button variant="outline" size="sm" aria-label={`Remove ${entry.title}`} aria-disabled={busy || undefined} onClick={() => void removeGame(entry)}>
            Remove
          </Button>
        )
      : null,
  }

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
        {editable ? null : <Muted>Contributors have read-only access to manifests.</Muted>}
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
        {editable && versions.status === 'error' ? (
          <LoadFailure
            message={`Couldn't load the versions to pin: ${errorMessage(versions.error)}`}
            onRetry={versions.reload}
            retryLabel="Try again: load the versions to pin"
          />
        ) : null}
      </Box>
      <ManifestGames manifest={manifest} language={language} controls={controls} />
      {editable ? (
        <Box sx={{ mt: 2 }}>
          <AddGame available={manifest.available} language={language} busy={busy} onAdd={(game) => void addGame(game)} />
        </Box>
      ) : null}
    </>
  )
}

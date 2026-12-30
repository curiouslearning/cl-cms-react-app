import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isNotFound, useApi, type AvailableGame, type GameManifest, type GameManifestChange, type GameManifestEntry, type InventoryItem, type ManifestPart } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { personText, purposeLabel, stateLabel } from '@/shared/lib/manifestLabels'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { Notice } from '@/shared/ui/notice'
import { LoadState } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'
import { StatusChip } from '@/shared/ui/status-chip'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { moveBackConfirm, promoteConfirm, publishNote, QA_LOCKED, stateRefusal, type StateRefusal } from '../model/manifestStates'
import { listingGroups, type ListingGroup } from '../model/listingGroups'
import { crossCheckCount, crossCheckText, partLabel } from '../model/manifestWords'
import { versionsOfPart } from '../model/pinVersions'
import { AddGame } from './AddGame'
import { LanguageAssetsCard } from './LanguageAssetsCard'
import { DetailsDialog, GameTitleDialog } from './ManifestDialogs'
import { ManifestGames, type GameRowControls } from './ManifestGames'
import { PinSelect } from './PinSelect'

const CHANGED = 'Someone else changed this manifest. It was loaded again, so check it and try again.'
const BUSY = 'Another change is still being saved. Try again when it is done.'
/** Git Issue 122: a promote or move back found the manifest in another state than the page showed. */
const STATE_CHANGED = 'Someone else changed the state of this manifest. It was loaded again, so check it and try again.'
/** Git Issue 122: a change found the manifest promoted to QA since the page read it. */
const NOW_IN_QA = "This manifest is in QA now, so it can't be changed. It was loaded again."
const STALE: Readonly<Record<string, string>> = {
  MANIFEST_CHANGED: CHANGED,
  MANIFEST_NOT_IN_DEVELOPMENT: STATE_CHANGED,
  MANIFEST_NOT_IN_QA: STATE_CHANGED,
  MANIFEST_IN_QA: NOW_IN_QA,
}

/** What a write came to: done, or refused with the reason; `changed` when the manifest was read again (`MANIFEST_CHANGED`, 404). */
type Written = { readonly ok: true } | { readonly ok: false; readonly changed: boolean; readonly reason: string }

/** "All manifests": back to the list, which is the only panel shown at `/manifests` on a narrow screen. */
const BACK = (
  <Button asChild variant="outline" size="sm">
    <Link to="/manifests">All manifests</Link>
  </Button>
)

/**
 * The right panel: a region named by its `h2`, the manifest's name ("Manifest" while there is none), with the purpose
 * chip and (Git Issue 122) the state chip, a details line and the editor's actions beside it.
 */
function Panel({
  title,
  chip,
  details,
  actions,
  children,
}: {
  readonly title: string
  readonly chip?: ReactNode
  readonly details?: ReactNode
  readonly actions?: ReactNode
  readonly children: ReactNode
}) {
  const headingId = useId()
  // One column no wider than the panel: a wide child (the games table) scrolls in its own container, not the page.
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, display: 'grid', gap: 0.5 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography component="h2" variant="h2" id={headingId}>
              {title}
            </Typography>
            {chip}
          </Box>
          {details ? <Box sx={{ typography: 'body2', color: 'text.secondary' }}>{details}</Box> : null}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {actions}
          {BACK}
        </Box>
      </Box>
      {children}
    </Box>
  )
}

/**
 * Git Issue 123 (R-52, R-53) and 116: the selected manifest, the right panel of the Manifests page, with its games, each
 * part's pinned version, the newer versions, whether each game ships and its asset check. `onListChanged` reads the
 * list panel again after a change; `onDeleted` leaves the manifest once it is deleted.
 */
export function ManifestPage({
  id,
  onListChanged,
  onDeleted,
}: {
  readonly id: string
  readonly onListChanged: () => Promise<void>
  readonly onDeleted: () => void
}) {
  const api = useApi()
  const result = useAsync(() => api.gameManifests.get(id), [api, id])

  if (result.status === 'loading') {
    return (
      <Panel title="Manifest">
        <LoadState />
      </Panel>
    )
  }
  if (result.status === 'error') {
    return (
      <Panel title="Manifest">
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
      </Panel>
    )
  }
  return (
    <ManifestView
      manifest={result.data}
      onChanged={(m) => {
        result.setData(() => m)
        void onListChanged()
      }}
      onDeleted={onDeleted}
      reload={() => Promise.all([result.reload(), onListChanged()]).then(() => undefined)}
    />
  )
}

function ManifestView({
  manifest,
  onChanged,
  onDeleted,
  reload,
}: {
  readonly manifest: GameManifest
  /** Shows the manifest a write answered. */
  readonly onChanged: (manifest: GameManifest) => void
  /** Leaves the deleted manifest for the list. */
  readonly onDeleted: () => void
  /** Reads the manifest again (after `MANIFEST_CHANGED` or a 404). */
  readonly reload: () => Promise<void>
}) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const editable = canEdit(user.role)
  // Git Issue 122: a manifest in QA can't be changed (the API refuses with MANIFEST_IN_QA); Production and Development can.
  const changeable = editable && manifest.state !== 'qa'
  // The versions a pin may move to, read for editors only (research R2).
  const versions = useAsync(() => (editable ? api.content.inventory() : Promise.resolve([])), [api, editable])
  // One write at a time: a second while one runs does nothing.
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const names = useLanguageNames()
  const language = languageNameOf(names.status === 'ready' ? names.data : null, manifest.langCode)
  const purpose = purposeLabel(manifest.purpose)
  const shortChecks = crossCheckText(crossCheckCount(manifest.entries))

  // Git Issue 122: a refused promote or move back, shown in the panel until the next change.
  const [refusal, setRefusal] = useState<StateRefusal | null>(null)
  // Git Issue 65: the groups that kept the manifest from being deleted, shown the same way.
  const [keptBy, setKeptBy] = useState<readonly ListingGroup[] | null>(null)

  /**
   * Runs one write with the shown version (`expectedVersion`) and shows the manifest it answers. A stale version or a
   * 404 reads the manifest again with a message; any other refusal shows the API's reason (FR-006), in a toast, or only in the
   * answer when a dialog shows it (`inForm`).
   */
  const write = async (
    what: string,
    done: string,
    run: (expectedVersion: number) => Promise<GameManifest | void>,
    {
      inForm = false,
      refused,
    }: {
      readonly inForm?: boolean
      /** Shows any other refusal itself, instead of the toast (Git Issue 122: promote and move back, in the panel). */
      readonly refused?: (error: unknown) => void
    } = {},
  ): Promise<Written> => {
    if (running.current) return { ok: false, changed: false, reason: BUSY }
    running.current = true
    setBusy(true)
    // A refusal in the panel is the last change's: it goes when the next change starts (Git Issue 122).
    setRefusal(null)
    setKeptBy(null)
    try {
      const answer = await run(manifest.version)
      // A delete answers nothing: the page leaves the manifest instead (`deleteManifest`).
      if (answer) onChanged(answer)
      toast.show(done)
      return { ok: true }
    } catch (error) {
      const stale = error instanceof ApiError && error.code !== null ? STALE[error.code] : undefined
      if (stale !== undefined) {
        toast.show(stale, 'error')
        // The versions to pin may have changed too. Busy until the new copies are in, so no change is made against the old one.
        await Promise.all([reload(), versions.reload()])
        return { ok: false, changed: true, reason: stale }
      }
      if (isNotFound(error)) {
        // Someone deleted the manifest (or the game): read it again, which shows "doesn't exist" or what is left, and the list.
        toast.show(`Couldn't ${what}: it no longer exists. The manifest was loaded again.`, 'error')
        await reload()
        return { ok: false, changed: true, reason: `Couldn't ${what}: it no longer exists.` }
      }
      // The versions list can't tell which packs are stored, so one that isn't is offered and refused here.
      const reason =
        error instanceof ApiError && error.code === 'PACK_NOT_READY'
          ? `Couldn't ${what}: that version's files are not stored yet. Nothing was changed.`
          : `Couldn't ${what}: ${errorMessage(error)}`
      if (refused) refused(error)
      else if (!inForm) toast.show(reason, 'error')
      return { ok: false, changed: false, reason }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  // After a promote or move back the button used is gone: focus goes to the other one once the answer renders.
  const stateActionsRef = useRef<HTMLElement>(null)
  const focusAfterState = useRef<'promote' | 'move-back' | null>(null)
  useEffect(() => {
    const target = focusAfterState.current
    if (!target || !stateActionsRef.current) return
    focusAfterState.current = null
    stateActionsRef.current.querySelector<HTMLButtonElement>(`button[data-state-action="${target}"]`)?.focus()
  }, [manifest])
  const changeState = async (action: 'promote' | 'move-back') => {
    if (running.current) return
    const promoting = action === 'promote'
    if (!(await confirm(promoting ? promoteConfirm(manifest, language) : moveBackConfirm(manifest, language)))) return
    // Set before the write, so the render of its answer finds it.
    focusAfterState.current = promoting ? 'move-back' : 'promote'
    const written = await write(
      promoting ? 'promote it to QA' : 'move it back',
      promoting ? 'Promoted to QA' : 'Moved back to Development',
      // The answer has no per-game checks, so it is not shown: the manifest is read again (with them) and the list too.
      (expectedVersion) =>
        (promoting ? api.gameManifests.promote(manifest.id, expectedVersion) : api.gameManifests.demote(manifest.id, expectedVersion)).then(() => undefined),
      { refused: (error) => setRefusal(stateRefusal(action, error, manifest.entries)) },
    )
    if (written.ok) await reload()
    else focusAfterState.current = null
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

  const [editingDetails, setEditingDetails] = useState(false)
  // The dialog closes when the write is done, or when the manifest was read again; otherwise it keeps what was typed and shows why.
  const saveDetails = async (change: GameManifestChange) => {
    const written = await write(
      'save the name and description',
      'Name and description saved',
      (expectedVersion) => api.gameManifests.update(manifest.id, change, expectedVersion),
      { inForm: true },
    )
    if (written.ok || written.changed) {
      setEditingDetails(false)
      return null
    }
    return written.reason
  }

  const deleteManifest = async () => {
    if (running.current) return
    const ok = await confirm({
      title: `Delete ${manifest.name}?`,
      description: "Its games list goes with it. Language manifests aren't affected.",
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    const refused = (error: unknown) => {
      const groups = listingGroups(error)
      if (groups) setKeptBy(groups)
      else toast.show(`Couldn't delete the manifest: ${errorMessage(error)}`, 'error')
    }
    if ((await write('delete the manifest', 'Manifest deleted', (expectedVersion) => api.gameManifests.remove(manifest.id, expectedVersion), { refused })).ok) {
      onDeleted()
    }
  }

  // No confirmation: switching back undoes it, and the game keeps its place and pins.
  const switchGame = (entry: GameManifestEntry) => {
    const to = entry.enabled ? 'off' : 'on'
    return write(`switch ${entry.title} ${to}`, `${entry.title} switched ${to}`, (expectedVersion) =>
      api.gameManifests.changeEntry(manifest.id, entry.appKey, { enabled: !entry.enabled }, expectedVersion),
    )
  }

  const [retitling, setRetitling] = useState<GameManifestEntry | null>(null)
  const saveTitle = async (entry: GameManifestEntry, title: string | null) => {
    const written = await write('save the title', 'Title saved', (expectedVersion) => api.gameManifests.changeEntry(manifest.id, entry.appKey, { title }, expectedVersion), {
      inForm: true,
    })
    if (written.ok || written.changed) {
      setRetitling(null)
      return null
    }
    return written.reason
  }

  // After a move, focus stays on the moved game: the same button, or the other one when the game reached an end. The
  // buttons are found by the game's key (`data-app-key`), as two games may have the same title.
  const gamesRef = useRef<HTMLDivElement>(null)
  const focusAfterMove = useRef<{ readonly appKey: string; readonly moves: readonly ('up' | 'down')[] } | null>(null)
  useEffect(() => {
    const target = focusAfterMove.current
    if (!target || !gamesRef.current) return
    focusAfterMove.current = null
    const buttons = Array.from(gamesRef.current.querySelectorAll<HTMLButtonElement>('button[data-move]'))
    for (const move of target.moves) {
      const button = buttons.find((b) => b.getAttribute('data-app-key') === target.appKey && b.getAttribute('data-move') === move)
      if (button) {
        button.focus()
        return
      }
    }
  }, [manifest])
  const moveGame = async (entry: GameManifestEntry, direction: 'up' | 'down') => {
    const keys = manifest.entries.map((e) => e.appKey)
    const from = keys.indexOf(entry.appKey)
    const to = direction === 'up' ? from - 1 : from + 1
    const other = keys[to]
    if (from < 0 || other === undefined) return
    keys[to] = entry.appKey
    keys[from] = other
    // Set before the write, so the render of its answer finds it.
    focusAfterMove.current = { appKey: entry.appKey, moves: [direction, direction === 'up' ? 'down' : 'up'] }
    const written = await write(`move ${entry.title} ${direction}`, `${entry.title} moved ${direction}`, (expectedVersion) =>
      api.gameManifests.order(manifest.id, keys, expectedVersion),
    )
    if (!written.ok) focusAfterMove.current = null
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
      changeable && versions.status === 'ready'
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
    actions: changeable
      ? (entry) => (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {entry.position > 1 ? (
              <Button
                variant="outline"
                size="sm"
                data-app-key={entry.appKey}
                data-move="up"
                aria-label={`Move ${entry.title} up`}
                aria-disabled={busy || undefined} onClick={() => void moveGame(entry, 'up')}>
                Move up
              </Button>
            ) : null}
            {entry.position < manifest.entries.length ? (
              <Button
                variant="outline"
                size="sm"
                data-app-key={entry.appKey}
                data-move="down"
                aria-label={`Move ${entry.title} down`}
                aria-disabled={busy || undefined} onClick={() => void moveGame(entry, 'down')}>
                Move down
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              aria-label={`Switch ${entry.title} ${entry.enabled ? 'off' : 'on'}`}
              aria-disabled={busy || undefined}
              onClick={() => void switchGame(entry)}
            >
              {entry.enabled ? 'Switch off' : 'Switch on'}
            </Button>
            <Button variant="outline" size="sm" aria-label={`Rename ${entry.title}`} aria-disabled={busy || undefined} onClick={() => (busy ? undefined : setRetitling(entry))}>
              Rename
            </Button>
            <Button variant="outline" size="sm" aria-label={`Remove ${entry.title}`} aria-disabled={busy || undefined} onClick={() => void removeGame(entry)}>
              Remove
            </Button>
          </Box>
        )
      : null,
  }

  return (
    <Panel
      title={manifest.name}
      chip={
        <>
          <StatusChip tone={purpose.tone}>{purpose.label}</StatusChip>
          <StatusChip tone={stateLabel(manifest.state).tone}>{stateLabel(manifest.state).label}</StatusChip>
        </>
      }
      details={
        <>
          {`${language} (${manifest.langCode}) · Version ${String(manifest.version)} · changed `}
          <LocalTime value={manifest.updatedAt} /> {`by ${personText(manifest.updatedBy)}`}
        </>
      }
      actions={
        editable ? (
          <>
            {/* Git Issue 122: Development → QA and back; Production is reached and kept by Publish only. */}
            {manifest.state === 'production' ? null : (
              <Box ref={stateActionsRef} sx={{ display: 'contents' }}>
                {manifest.state === 'development' ? (
                  <Button size="sm" data-state-action="promote" aria-disabled={busy || undefined} onClick={() => void changeState('promote')}>
                    Promote to QA
                  </Button>
                ) : (
                  <Button size="sm" data-state-action="move-back" aria-disabled={busy || undefined} onClick={() => void changeState('move-back')}>
                    Move back to Development
                  </Button>
                )}
              </Box>
            )}
            {changeable ? (
              <Button variant="outline" size="sm" aria-disabled={busy || undefined} onClick={() => (busy ? undefined : setEditingDetails(true))}>
                Edit name and description
              </Button>
            ) : null}
            {/* A language manifest is made and kept with its language: the API refuses deleting one (409 LANGUAGE_MANIFEST). */}
            {manifest.purpose === 'language' || !changeable ? null : (
              <Button variant="outline" size="sm" aria-disabled={busy || undefined} onClick={() => void deleteManifest()}>
                Delete manifest
              </Button>
            )}
          </>
        ) : null
      }
    >
      {changeable ? (
        <>
          <DetailsDialog manifest={manifest} open={editingDetails} onClose={() => setEditingDetails(false)} onSave={saveDetails} />
          <GameTitleDialog entry={retitling} onClose={() => setRetitling(null)} onSave={saveTitle} />
        </>
      ) : null}
      <Box sx={{ display: 'grid', gap: 1.5 }}>
        {refusal ? (
          <Notice tone="error" role="alert">
            {refusal.text}
            {refusal.games.length > 0 ? (
              <Box component="ul" aria-label="Games that fail their asset check" sx={{ my: 0.5, pl: 2.5 }}>
                {refusal.games.map((game) => (
                  <li key={game}>{game}</li>
                ))}
              </Box>
            ) : null}
            {refusal.assetsLink ? (
              <>
                {' '}
                <RouterLink to={`/inventory/requirements/language-assets?language=${encodeURIComponent(manifest.langCode)}`}>See the language assets</RouterLink>
              </>
            ) : null}
          </Notice>
        ) : null}
        {keptBy ? (
          <Notice tone="error" role="alert">
            This manifest wasn&apos;t deleted: groups get it. Take it away from each one first. If a group is closed, reopen it, take the manifest away and close it again.
            <Box component="ul" aria-label="Groups that get this manifest" sx={{ my: 0.5, pl: 2.5 }}>
              {keptBy.map((group) => (
                <li key={group.id}>
                  <RouterLink to={`/groups/${encodeURIComponent(group.id)}`}>{group.name}</RouterLink>
                </li>
              ))}
            </Box>
          </Notice>
        ) : null}
        {manifest.description ? <Muted>{manifest.description}</Muted> : null}
        <Notice tone="info" role="note">
          {manifest.purpose === 'language' ? (
            <>
              {publishNote(manifest.state, language)} <RouterLink to="/publish">Go to Publish</RouterLink>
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
        {editable && manifest.state === 'qa' ? <Notice tone="info" role="note">{QA_LOCKED}</Notice> : null}
        {changeable && versions.status === 'error' ? (
          <LoadFailure
            message={`Couldn't load the versions to pin: ${errorMessage(versions.error)}`}
            onRetry={versions.reload}
            retryLabel="Try again: load the versions to pin"
          />
        ) : null}
      </Box>
      <Box ref={gamesRef}>
        <ManifestGames manifest={manifest} controls={controls} />
      </Box>
      <LanguageAssetsCard manifest={manifest} language={language} />
      {changeable ? (
        <Box>
          <AddGame available={manifest.available} language={language} busy={busy} onAdd={(game) => void addGame(game)} />
        </Box>
      ) : null}
    </Panel>
  )
}

import Box from '@mui/material/Box'
import { useLayoutEffect, useRef, useState } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { DraftPreviewDialog, type DraftGame } from '@/features/preview'
import { ApiError, errorMessage, useApi, type AppState, type GameManifestState, type Language, type LanguageApp, type LanguageAppList } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, VisuallyHidden } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Notice } from '@/shared/ui/notice'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { moveKey, sameOrder } from '../model/appOrder'
import { controlId, splitApps, withOrder, withReset, withState, withTitle } from '../model/appRows'
import { LanguageAppRow, type AppRowActions } from './LanguageAppRow'

/** The status notice (AC8): a language in one of these statuses is not published, whatever its apps. */
const UNPUBLISHED_STATUS: Partial<Record<Language['status'], string>> = {
  draft: 'This language is a draft: it is not published while it is in that status. You can still set up its apps.',
  retired: 'This language is retired: it is not published while it is in that status. You can still set up its apps.',
}

/** Git Issue 124: a manifest state in words (the word is always shown, never a colour alone). */
const STATE_WORD: Record<GameManifestState, string> = { development: 'Development', qa: 'QA', production: 'Production' }

/**
 * The Apps tab of a language (spec 024, CLT-214): the apps that have a lang pack in it, what goes live with each and
 * why one can't, then the removed ones. Editors change them; every change shows at once and is undone, with the error,
 * when its save fails (AC10, D3). One save runs at a time: the controls stay focusable but do nothing meanwhile.
 * Changes go live only after Publish (AC12). Git Issue 124: the list is the language's manifest, named with its version
 * and state and linked to the Manifests page; every change changes that manifest, and none can while it is in QA.
 */
export function LanguageAppsTab({ language }: { readonly language: Language }) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const result = useAsync(() => api.languageApps.list(language.code), [api, language.code])
  // What the screen shows while a save runs (the change already applied); null shows the API's last answer.
  const [pending, setPending] = useState<LanguageAppList | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const [failure, setFailure] = useState<string | null>(null)
  // Each reorder is announced (D9), so a screen reader user hears where the app went.
  const [announcement, setAnnouncement] = useState('')
  const [dragged, setDragged] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const statusNotice = UNPUBLISHED_STATUS[language.status]
  const saved = result.status === 'ready' ? result.data : null
  const manifest = saved?.manifest ?? null
  const inQa = manifest?.state === 'qa'
  const editable = canEdit(user.role) && !inQa
  const shown = pending ?? saved
  /*
   * The control that keeps focus through a change: a moved row, or a removed or re-added app's new button, is rendered
   * anew and the browser drops focus to the page. Set when the change starts (where it is shown at once) and again when
   * it ends (done or undone); after each render, while focus has been dropped, it goes back there (T012).
   */
  const focusNext = useRef<string | null>(null)
  useLayoutEffect(() => {
    const target = focusNext.current
    if (target === null) return
    const active = document.activeElement
    if (active === null || active === document.body) {
      const controls = document.querySelectorAll<HTMLElement>('[data-app-control]')
      ;[...controls].find((el) => el.dataset['appControl'] === target)?.focus()
    }
    if (!busy) focusNext.current = null
  })

  /**
   * Shows `next(list)` at once, saves with `save`, then shows the API's answer; on failure the screen goes back to the
   * last answer and the error is shown (D3). `save` answers null when the change is saved but answered no list (Reset,
   * 204): the change stays shown and the list is read again. `focus` names the control to focus afterwards.
   */
  const change = async (
    next: (list: LanguageAppList) => LanguageAppList,
    save: () => Promise<LanguageAppList | null>,
    focus?: (done: boolean) => string,
  ) => {
    if (running.current || saved === null) return
    running.current = true
    setBusy(true)
    setFailure(null)
    const shownNow = next(saved)
    if (focus) focusNext.current = focus(true)
    setPending(shownNow)
    try {
      const answer = await save()
      result.setData(() => answer ?? shownNow)
      // A failed read shows as a load failure with "Try again", never as "undone": the server kept the change (T010).
      if (answer === null) result.reload()
      if (focus) focusNext.current = focus(true)
    } catch (error) {
      setAnnouncement('')
      setFailure(`Couldn't save the change, so it was undone: ${errorMessage(error)}`)
      if (focus) focusNext.current = focus(false)
    } finally {
      setPending(null)
      running.current = false
      setBusy(false)
    }
  }

  const setState = (app: LanguageApp, state: AppState, focus?: (done: boolean) => string) =>
    change((list) => withState(list, app.appKey, state), () => api.languageApps.setState(language.code, app.appKey, state), focus)

  /** Moves an app to `to` in the list of apps that are not removed and saves the whole order in one call (D2). */
  const move = (app: LanguageApp, to: number, control?: 'move-up' | 'move-down') => {
    if (running.current || saved === null) return
    const keys = splitApps(saved.apps).listed.map((a) => a.appKey)
    const next = moveKey(keys, keys.indexOf(app.appKey), to)
    if (sameOrder(keys, next)) return
    setAnnouncement(`Moved ${app.title} to position ${String(next.indexOf(app.appKey) + 1)} of ${String(next.length)}.`)
    void change(
      (list) => withOrder(list, next),
      () => api.languageApps.setOrder(language.code, next),
      control ? () => controlId(app, control) : undefined,
    )
  }

  const endDrag = () => {
    setDragged(null)
    setOver(null)
  }

  const actions: AppRowActions = {
    onMove: move,
    drag: {
      dragged,
      over,
      onStart: (app) => setDragged(app.appKey),
      onOver: (app) => setOver(app.appKey),
      onDrop: (target) => {
        const app = saved?.apps.find((a) => a.appKey === dragged)
        endDrag()
        if (!app || saved === null) return
        move(app, splitApps(saved.apps).listed.findIndex((a) => a.appKey === target.appKey))
      },
      onEnd: endDrag,
      onLeave: () => setOver(null),
    },
    onTitle: (app, title) => {
      const trimmed = title.trim()
      void change(
        (list) => withTitle(list, app.appKey, trimmed),
        () => api.languageApps.setTitle(language.code, app.appKey, trimmed === '' ? null : trimmed),
      )
    },
    onReset: (app) => {
      // Shown at once (FR-017); Reset answers nothing (204), so the list is read again afterwards (T010). Its button
      // goes once the app is on with its default title, so focus "Edit title" once done.
      void change(
        (list) => withReset(list, app.appKey),
        async () => {
          await api.languageApps.reset(language.code, app.appKey)
          return null
        },
        (done) => controlId(app, done ? 'edit-title' : 'reset'),
      )
    },
    busy,
    onToggle: (app) => void setState(app, app.state === 'on' ? 'off' : 'on'),
    onRemove: (app) => {
      if (running.current) return
      void (async () => {
        const ok = await confirm({
          title: `Remove "${app.title}" from ${language.displayName}?`,
          description: `It leaves this language's manifest, with its edited title, and stays out, even when new packs are uploaded. You can re-add it from "Removed": it comes back at the end with its default title.`,
          confirmLabel: 'Remove',
          destructive: true,
        })
        // Done: focus its Re-add in "Removed"; undone: its Remove again.
        if (ok) await setState(app, 'removed', (done) => controlId(app, done ? 're-add' : 'remove'))
      })()
    },
    onReAdd: (app) => void setState(app, 'on', (done) => controlId(app, done ? 'remove' : 're-add')),
  }

  return (
    <>
      <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
        <Muted>
          Changes here go live for app users only after the next Publish. <RouterLink to="/publish">Go to Publish</RouterLink>
        </Muted>
        {manifest ? (
          <Muted>
            These apps are the language manifest, version {manifest.version}{manifest.state === null ? '' : `, ${STATE_WORD[manifest.state]}`}.{' '}
            <RouterLink to={`/manifests/${encodeURIComponent(manifest.id)}`}>Open in Manifests</RouterLink>
          </Muted>
        ) : null}
        {inQa ? (
          <Notice tone="info" role="note">
            This language&apos;s manifest is in QA, so its apps can&apos;t be changed here. Move it back to Development on the Manifests page first.
          </Notice>
        ) : null}
        {statusNotice ? (
          <Notice tone="info" role="note">
            {statusNotice}
          </Notice>
        ) : null}
        {failure ? <ErrorText>{failure}</ErrorText> : null}
        <VisuallyHidden>
          <span role="status" aria-label="App order">{announcement}</span>
        </VisuallyHidden>
      </Box>
      {result.status === 'error' && result.error instanceof ApiError && result.error.status === 404 ? (
        // The language was deleted after the page loaded (T013): trying again can't help.
        <Muted>
          This language no longer exists. <RouterLink to="/languages">All languages</RouterLink>
        </Muted>
      ) : result.status === 'error' ? (
        <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the apps" />
      ) : shown === null ? (
        <LoadState />
      ) : shown.apps.length === 0 ? (
        <SectionCard title="Apps">
          <Muted>
            This language has no lang packs yet, so it has no apps. <RouterLink to="/upload">Upload a lang pack</RouterLink>
          </Muted>
        </SectionCard>
      ) : (
        <AppLists language={language} list={shown} actions={editable ? actions : null} />
      )}
    </>
  )
}

function AppLists({
  language,
  list,
  actions,
}: {
  readonly language: Language
  readonly list: LanguageAppList
  /** Null for users without an editor role: a read-only list (AC11). */
  readonly actions: AppRowActions | null
}) {
  const { listed, removed } = splitApps(list.apps)
  const [playing, setPlaying] = useState<DraftGame | null>(null)
  return (
    <>
      <DraftPreviewDialog game={playing} onClose={() => setPlaying(null)} />
      {list.visibleCount === 0 ? (
        <Box sx={{ mb: 2 }}>
          <Notice tone="error" role="note">
            No app is visible: {language.displayName} will not be published until at least one app is visible.
          </Notice>
        </Box>
      ) : null}
      <SectionCard title="Apps">
        {listed.length === 0 ? (
          <Muted>Every app of this language is removed.</Muted>
        ) : (
          <Box
            component="ol"
            aria-label="Apps in order"
            sx={{ listStyle: 'none', m: 0, p: 0 }}
            onDragLeave={(event: React.DragEvent) => {
              // Leaving for a place outside the list (not a row inside it) clears the drop outline (T014).
              const to = event.relatedTarget
              if (!(to instanceof Node && event.currentTarget.contains(to))) actions?.drag.onLeave()
            }}
          >
            {listed.map((app, index) => (
              <LanguageAppRow key={app.appKey} app={app} actions={actions} onPlay={() => setPlaying({ langCode: language.code, appKey: app.appKey })} place={{ index, count: listed.length }} />
            ))}
          </Box>
        )}
      </SectionCard>
      {removed.length > 0 ? (
        <SectionCard title="Removed">
          <Muted>
            Removed apps are not in the language manifest and stay out, even when new packs are uploaded. Re-adding one puts it at the end with its
            default title.
          </Muted>
          <Box component="ul" aria-label="Removed apps" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {removed.map((app) => (
              <LanguageAppRow key={app.appKey} app={app} actions={actions} />
            ))}
          </Box>
        </SectionCard>
      ) : null}
    </>
  )
}

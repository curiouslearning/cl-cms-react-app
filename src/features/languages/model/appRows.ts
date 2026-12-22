import type { AppState, LanguageApp, LanguageAppList } from '@/shared/api'

import { packKindLabel } from './problemText'

/** The apps in the main list (not removed, in list order) and the removed ones (spec 024 FR-003). */
export function splitApps(apps: readonly LanguageApp[]): { readonly listed: LanguageApp[]; readonly removed: LanguageApp[] } {
  return { listed: apps.filter((a) => a.state !== 'removed'), removed: apps.filter((a) => a.state === 'removed') }
}

export type AppStateLabel = 'Visible' | 'Off' | 'Not published' | 'Removed'

/** What a row says of its state (FR-004): on and visible, off, on but kept out by a problem, or removed. */
export function stateLabel(app: LanguageApp): AppStateLabel {
  switch (app.state) {
    case 'on':
      return app.visible ? 'Visible' : 'Not published'
    case 'off':
      return 'Off'
    case 'removed':
      return 'Removed'
    default: {
      const exhaustive: never = app.state
      return exhaustive
    }
  }
}

const KIND_ORDER = { engine: 0, core: 1, lang: 2 } as const

/** The pack versions that go live, e.g. "Engine v3 · Book v2 · Language v5" (AC2). */
export function packText(app: LanguageApp): string {
  return [...app.packs]
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
    .map((p) => `${packKindLabel(p.kind)} v${String(p.version)}`)
    .join(' · ')
}

/**
 * The pack versions an app's line says go live (AC2), only for an app that is on: one that is off or removed doesn't
 * go live (Git Issue 150). Null when there is nothing to say.
 */
export function goesLiveText(app: LanguageApp): string | null {
  return app.state === 'on' && app.packs.length > 0 ? packText(app) : null
}

/**
 * Whether Reset would change the app (D4): it is not on, or has an edited title. Since Git Issue 124 its place is not
 * a change: every game of the language manifest has one, and Reset keeps it.
 */
export function canReset(app: LanguageApp): boolean {
  return app.state !== 'on' || !app.isDefaultTitle
}

/** A list with these apps and its visible count recounted. */
const withApps = (list: LanguageAppList, apps: readonly LanguageApp[]): LanguageAppList => ({
  ...list,
  apps,
  visibleCount: apps.filter((a) => a.visible).length,
})

const replace = (list: LanguageAppList, appKey: string, change: (app: LanguageApp) => LanguageApp): LanguageAppList =>
  withApps(list, list.apps.map((a) => (a.appKey === appKey ? change(a) : a)))

/**
 * The list as it will look once the state is saved, shown at once (D3); the API's answer replaces it. Git Issue 124: a
 * removed app leaves the language manifest with its title, so it shows its default title, removed and re-added.
 */
export function withState(list: LanguageAppList, appKey: string, state: AppState): LanguageAppList {
  return replace(list, appKey, (a) => {
    const visible = state === 'on' && a.problems.length === 0
    if (state !== 'removed' && a.state !== 'removed') return { ...a, state, visible }
    return { ...a, state, visible, title: a.defaultTitle, isDefaultTitle: true, order: state === 'removed' ? null : a.order }
  })
}

/** The list once the title is saved: an empty title shows the default (AC5). */
export function withTitle(list: LanguageAppList, appKey: string, title: string): LanguageAppList {
  const trimmed = title.trim()
  return replace(list, appKey, (a) => ({ ...a, title: trimmed === '' ? a.defaultTitle : trimmed, isDefaultTitle: trimmed === '' }))
}

/** The list once the app is reset: on, its default title, in the same place (Git Issue 124). */
export function withReset(list: LanguageAppList, appKey: string): LanguageAppList {
  return replace(list, appKey, (a) => ({
    ...a,
    state: 'on',
    title: a.defaultTitle,
    isDefaultTitle: true,
    visible: a.problems.length === 0,
  }))
}

/** The list with the apps that are not removed in the order of `keys` (removed apps keep their place after them). */
export function withOrder(list: LanguageAppList, keys: readonly string[]): LanguageAppList {
  const { listed, removed } = splitApps(list.apps)
  const byKey = new Map(listed.map((a) => [a.appKey, a]))
  const ordered = keys.flatMap((k, i): LanguageApp[] => {
    const app = byKey.get(k)
    return app === undefined ? [] : [{ ...app, order: i + 1 }]
  })
  return withApps(list, [...ordered, ...removed])
}

/** The `data-app-control` value of one of an app's controls, so the tab can put focus back on it after a change. */
export function controlId(app: Pick<LanguageApp, 'appKey'>, control: string): string {
  return `${app.appKey}|${control}`
}

import type { LanguageAppsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { AppProblem, ChosenPack, ItemKind, LanguageApp, LanguageAppList } from '../types'
import { findEngine, findLanguage, languageManifestState, type GameManifestEntryRecord, type GameManifestRecord, type MockDb } from './db'
import { automaticLanguageApps, defaultTitleOf, ensureLanguageManifests } from './gameManifests'
import { badRequest, notFound, type MockRuntime } from './runtime'

/** One game of the language manifest as the API's `assembleManifestApps` describes it: its pinned packs, at its position. */
function manifestApp(db: MockDb, langCode: string, entry: GameManifestEntryRecord, position: number): LanguageApp {
  const pinned = (kind: ItemKind) => {
    const id = entry.pins[kind]
    return id === null ? undefined : db.items.find((i) => i.id === id)
  }
  const [engineItem, coreItem, langItem] = [pinned('engine'), pinned('core'), pinned('lang')]
  const problems: AppProblem[] = []
  if (findEngine(db, entry.engine) === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-record' })
  else if (engineItem === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-pack' })
  if (entry.book !== null && coreItem === undefined) problems.push({ code: 'missing-book-pack', bookSlug: entry.book })
  // The API's `pinned-version-missing`, as the HTTP client reads a code it does not know.
  for (const kind of ['engine', 'core', 'lang'] as const) {
    if (entry.pins[kind] !== null && pinned(kind) === undefined) problems.push({ code: 'other', unknownCode: 'pinned-version-missing' })
  }
  if (langItem && !langItem.hasIcon) problems.push({ code: 'missing-icon', pack: { id: langItem.id, kind: langItem.kind, version: langItem.version } })
  const defaultTitle = defaultTitleOf(db, entry.engine, entry.book)
  const state = entry.enabled ? 'on' : 'off'
  return {
    appKey: entry.appKey,
    appId: `${entry.appKey}::${langCode}`,
    engineSlug: entry.engine,
    bookSlug: entry.book,
    state,
    title: entry.title ?? defaultTitle,
    defaultTitle,
    isDefaultTitle: entry.title === null,
    order: position,
    packs: [engineItem, coreItem, langItem].flatMap((i): ChosenPack[] => (i ? [{ kind: i.kind, id: i.id, version: i.version, size: i.size }] : [])),
    hasIcon: langItem?.hasIcon ?? false,
    problems,
    visible: state === 'on' && problems.length === 0,
  }
}

const languageManifestOf = (db: MockDb, langCode: string): GameManifestRecord | undefined =>
  db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === langCode)

/**
 * A language's app list, as the API builds it since its Git Issue 121 (and 124): the language manifest's games in
 * position order (made first if the language has none), then the games with a lang pack that it does not list, as
 * `removed`, with their default title and no order, by title then key; with the manifest's id, version and state.
 */
export function buildLanguageApps(db: MockDb, langCode: string, now: string): LanguageAppList {
  ensureLanguageManifests(db, now)
  const record = languageManifestOf(db, langCode)
  const entries = record?.entries ?? []
  const games = entries.map((entry, i) => manifestApp(db, langCode, entry, i + 1))
  const listed = new Set(entries.map((e) => e.appKey))
  const removed = automaticLanguageApps(db, langCode, [])
    .filter((app) => !listed.has(app.appKey))
    .map((app): LanguageApp => ({ ...app, state: 'removed', visible: false }))
  const apps = [...games, ...removed]
  return {
    langCode,
    apps,
    visibleCount: apps.filter((a) => a.visible).length,
    manifest: record ? { id: record.id, version: record.version, state: record.state } : null,
  }
}

/**
 * Spec 024 and Git Issue 124: the language-app routes of CLT-213, in memory, as views of the language manifest. Each
 * write changes the manifest and nothing else (its version goes up by one and names who changed it; a write that
 * changes nothing leaves it). An unknown language, or a key that is not in the list, is 404; a title on a removed app
 * is 404; an order must name every app that is not removed exactly once (400 otherwise, nothing changes); every write
 * of a language whose manifest is in QA is 409 `MANIFEST_IN_QA` (Git Issue 122).
 */
export function mockLanguageApps(rt: MockRuntime): LanguageAppsApi {
  const language = (code: string) => {
    if (!findLanguage(rt.db, code)) throw notFound(`Language "${code}" not found`)
  }
  const list = (code: string) => buildLanguageApps(rt.db, code, rt.nowIso())
  /** The language manifest to change, refused while it is in QA, and the app the key names (404 when it has none). */
  const forWrite = (code: string, appKey: string | null): { record: GameManifestRecord; app: LanguageApp | undefined } => {
    language(code)
    if (languageManifestState(rt.db, code) === 'qa') {
      throw new ApiError('This manifest is in QA and cannot be changed: move it back to development first', 409, { code: 'MANIFEST_IN_QA', details: { state: 'qa' } })
    }
    const apps = list(code).apps
    const record = languageManifestOf(rt.db, code)
    if (!record) throw notFound(`Language "${code}" has no language manifest`)
    if (appKey === null) return { record, app: undefined }
    const app = apps.find((a) => a.appKey === appKey)
    if (!app) throw notFound(`Language ${code} has no app ${appKey}`)
    return { record, app }
  }
  const changed = (record: GameManifestRecord) => {
    record.version += 1
    record.updatedAt = rt.nowIso()
    record.updatedBy = rt.actor() ?? ''
  }
  /** A game the manifest does not list, added at the end with its default title and the newest version of each part. */
  const add = (record: GameManifestRecord, app: LanguageApp, enabled: boolean) => {
    const pinOf = (kind: ItemKind) => app.packs.find((p) => p.kind === kind)?.id ?? null
    record.entries.push({ appKey: app.appKey, engine: app.engineSlug, book: app.bookSlug, title: null, enabled, pins: { engine: pinOf('engine'), core: pinOf('core'), lang: pinOf('lang') } })
    changed(record)
  }
  const entryOf = (record: GameManifestRecord, appKey: string) => record.entries.find((e) => e.appKey === appKey)

  return {
    list: (code) =>
      rt.call('signed-in', () => {
        language(code)
        return list(code)
      }),
    setState: (code, appKey, state) =>
      rt.call('editor', () => {
        const { record, app } = forWrite(code, appKey)
        const entry = entryOf(record, appKey)
        if (state === 'removed') {
          if (entry) {
            record.entries = record.entries.filter((e) => e !== entry)
            changed(record)
          }
        } else if (entry === undefined) {
          if (app) add(record, app, state === 'on')
        } else if (entry.enabled !== (state === 'on')) {
          entry.enabled = state === 'on'
          changed(record)
        }
        return list(code)
      }),
    setTitle: (code, appKey, title) =>
      rt.call('editor', () => {
        const { record } = forWrite(code, appKey)
        // The API checks the length of the title as sent, before trimming (T015).
        if (title !== null && title.length > 200) throw badRequest('title: at most 200 characters')
        const entry = entryOf(record, appKey)
        if (!entry) throw notFound(`${appKey} is removed in ${code}: switch it on first`)
        const trimmed = title?.trim() ?? ''
        const next = trimmed === '' ? null : trimmed
        if (entry.title !== next) {
          entry.title = next
          changed(record)
        }
        return list(code)
      }),
    setOrder: (code, appKeys) =>
      rt.call('editor', () => {
        const { record } = forWrite(code, null)
        const known = new Set(record.entries.map((e) => e.appKey))
        const named = new Set(appKeys)
        if (named.size !== appKeys.length || named.size !== known.size || appKeys.some((k) => !known.has(k))) {
          throw badRequest('appKeys must name each app of the language that is not removed exactly once')
        }
        const ordered = appKeys.flatMap((k) => entryOf(record, k) ?? [])
        if (ordered.some((e, i) => e !== record.entries[i])) {
          record.entries = ordered
          changed(record)
        }
        return list(code)
      }),
    reset: (code, appKey) =>
      rt.call('editor', () => {
        const { record, app } = forWrite(code, appKey)
        const entry = entryOf(record, appKey)
        if (entry === undefined) {
          if (app) add(record, app, true)
        } else if (!entry.enabled || entry.title !== null) {
          entry.enabled = true
          entry.title = null
          changed(record)
        }
      }),
  }
}

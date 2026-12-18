import type { GameManifestsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type {
  AvailableGame,
  GameManifest,
  GameManifestEntry,
  GameManifestSummary,
  ItemKind,
  ManifestPart,
  ManifestProblem,
} from '../types'
import { findCore, findEngine, newUuid, type GameManifestEntryRecord, type GameManifestRecord, type ItemRecord, type MockDb } from './db'
import { buildLanguageApps } from './languageApps'
import type { MockRequirementLists } from './requirements'
import { badRequest, notFound, type MockRuntime } from './runtime'

const appKeyOf = (engine: string, book: string | null) => (book === null ? engine : `${engine}:${book}`)

const newestOf = (items: readonly ItemRecord[]): ItemRecord | undefined =>
  items.reduce<ItemRecord | undefined>((best, i) => (best === undefined || i.version > best.version ? i : best), undefined)

/** The versions of one part of a game in a language: same kind, engine, book (book games) and, for `lang`, language. */
function slotItems(db: MockDb, kind: ItemKind, engine: string, book: string | null, langCode: string): ItemRecord[] {
  return db.items.filter(
    (i) =>
      i.kind === kind &&
      i.engineSlug === engine &&
      (kind === 'engine' || i.bookSlug === book) &&
      (kind !== 'lang' || i.langCode === langCode),
  )
}

const partsOf = (book: string | null): ItemKind[] => (book === null ? ['engine', 'lang'] : ['engine', 'core', 'lang'])

/**
 * Each language without a language manifest gets one, as the API's start-up step makes it (API DEVSPEC 39.4): by
 * `system`, named after the language, one game per app of its list that is not removed, in the list's order, with the
 * saved title, on when its state is `on`, each part pinned to the version the list chose.
 */
export function ensureLanguageManifests(db: MockDb, now: string): void {
  for (const language of db.languages) {
    if (db.gameManifests.some((m) => m.purpose === 'language' && m.langCode === language.code)) continue
    const entries: GameManifestEntryRecord[] = buildLanguageApps(db, language.code)
      .apps.filter((app) => app.state !== 'removed')
      .map((app) => {
        const pinOf = (kind: ItemKind) => app.packs.find((p) => p.kind === kind)?.id ?? null
        return {
          appKey: app.appKey,
          engine: app.engineSlug,
          book: app.bookSlug,
          title: app.isDefaultTitle ? null : app.title,
          enabled: app.state === 'on',
          pins: { engine: pinOf('engine'), core: pinOf('core'), lang: pinOf('lang') },
        }
      })
    db.gameManifests.push({
      id: newUuid(db),
      purpose: 'language',
      langCode: language.code,
      name: language.displayName,
      description: '',
      version: 1,
      entries,
      createdAt: now,
      createdBy: 'system',
      updatedAt: now,
      updatedBy: 'system',
    })
  }
}

/** The manifests already made that pin `itemId` (what blocks deleting it, 409 `VERSION_IS_PINNED`). */
export function manifestsPinning(db: MockDb, itemId: string): { id: string; name: string; langCode: string }[] {
  return db.gameManifests
    .filter((m) => m.entries.some((e) => e.pins.engine === itemId || e.pins.core === itemId || e.pins.lang === itemId))
    .map((m) => ({ id: m.id, name: m.name, langCode: m.langCode }))
}

function defaultTitleOf(db: MockDb, engine: string, book: string | null): string {
  return book === null ? (findEngine(db, engine)?.title ?? engine) : (findCore(db, engine, book)?.title ?? book)
}

function entryView(db: MockDb, record: GameManifestRecord, entry: GameManifestEntryRecord, index: number, lists: MockRequirementLists): GameManifestEntry {
  const problems: ManifestProblem[] = []
  const parts: ManifestPart[] = partsOf(entry.book).map((kind) => {
    const pinId = entry.pins[kind]
    const item = pinId === null ? undefined : db.items.find((i) => i.id === pinId)
    if (pinId !== null && item === undefined) problems.push({ code: 'pinned-version-missing', kind, itemId: pinId })
    const newest = newestOf(slotItems(db, kind, entry.engine, entry.book, record.langCode))
    return {
      kind,
      pinned: item ? { id: item.id, version: item.version, ready: true } : null,
      newest: newest ? { id: newest.id, version: newest.version } : null,
      newerAvailable: item !== undefined && newest !== undefined && newest.version > item.version,
    }
  })
  const pinned = (kind: ItemKind) => {
    const id = entry.pins[kind]
    return id === null ? undefined : db.items.find((i) => i.id === id)
  }
  if (findEngine(db, entry.engine) === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-record' })
  else if (entry.pins.engine === null) problems.push({ code: 'missing-runtime', missing: 'engine-pack' })
  if (entry.book !== null && entry.pins.core === null) problems.push({ code: 'missing-book-pack', bookSlug: entry.book })
  const lang = pinned('lang')
  if (lang && !lang.hasIcon) problems.push({ code: 'missing-icon', pack: { id: lang.id, kind: lang.kind, version: lang.version } })
  const defaultTitle = defaultTitleOf(db, entry.engine, entry.book)
  const appId = `${entry.appKey}::${record.langCode}`
  const title = entry.title ?? defaultTitle
  const check = lists.appCheck({ engineSlug: entry.engine, coreSlug: entry.book }, record.langCode, { appId, title })
  return {
    appKey: entry.appKey,
    appId,
    engine: entry.engine,
    book: entry.book,
    position: index + 1,
    title,
    defaultTitle,
    isDefaultTitle: entry.title === null,
    enabled: entry.enabled,
    parts,
    hasIcon: lang?.hasIcon ?? false,
    problems,
    visible: entry.enabled && problems.length === 0,
    check: { status: check.status, message: check.message },
  }
}

/** The games with a language pack in the language that the manifest does not list, by default title then key. */
function availableOf(db: MockDb, record: GameManifestRecord): AvailableGame[] {
  const listed = new Set(record.entries.map((e) => e.appKey))
  const games = new Map<string, { engine: string; book: string | null }>()
  for (const item of db.items) {
    if (item.kind !== 'lang' || item.langCode !== record.langCode) continue
    const appKey = appKeyOf(item.engineSlug, item.bookSlug)
    if (!listed.has(appKey)) games.set(appKey, { engine: item.engineSlug, book: item.bookSlug })
  }
  return [...games]
    .map(([appKey, { engine, book }]) => ({
      appKey,
      engine,
      book,
      defaultTitle: defaultTitleOf(db, engine, book),
      newest: partsOf(book).flatMap((kind) => {
        const item = newestOf(slotItems(db, kind, engine, book, record.langCode))
        return item ? [{ kind, id: item.id, version: item.version }] : []
      }),
    }))
    .sort((a, b) => a.defaultTitle.localeCompare(b.defaultTitle, 'en') || (a.appKey < b.appKey ? -1 : a.appKey > b.appKey ? 1 : 0))
}

function view(db: MockDb, record: GameManifestRecord, lists: MockRequirementLists): GameManifest {
  const entries = record.entries.map((e, i) => entryView(db, record, e, i, lists))
  return { ...summaryOf(record, entries), entries, available: availableOf(db, record) }
}

function summaryOf(record: GameManifestRecord, entries: readonly GameManifestEntry[]): GameManifestSummary {
  return {
    id: record.id,
    purpose: record.purpose,
    langCode: record.langCode,
    name: record.name,
    description: record.description,
    version: record.version,
    entryCount: entries.length,
    visibleCount: entries.filter((e) => e.visible).length,
    problemCount: entries.filter((e) => e.problems.length > 0).length,
    createdAt: record.createdAt,
    createdBy: record.createdBy,
    updatedAt: record.updatedAt,
    updatedBy: record.updatedBy,
  }
}

const refused = (status: number, code: string, message: string, details?: unknown) => new ApiError(message, status, { code, details })

/**
 * Git Issue 123: the API's manifest routes (its Git Issue 121, DEVSPEC 39) in memory: list, read with checks, and the
 * three writes the page uses, each with `expectedVersion`. The mock's Apps tab does not write the language manifest
 * (the API's does), and deleting a version checks only the manifests already made.
 */
export function mockGameManifests(rt: MockRuntime, lists: MockRequirementLists): GameManifestsApi {
  const find = (id: string): GameManifestRecord => {
    ensureLanguageManifests(rt.db, rt.nowIso())
    const record = rt.db.gameManifests.find((m) => m.id === id)
    if (!record) throw notFound(`Manifest "${id}" not found`)
    return record
  }
  /** Finds the manifest and checks `expectedVersion` (409 `MANIFEST_CHANGED` with the current version). */
  const forWrite = (id: string, expectedVersion: number): GameManifestRecord => {
    const record = find(id)
    if (record.version !== expectedVersion) {
      throw refused(409, 'MANIFEST_CHANGED', `The manifest changed: it is at version ${String(record.version)}. Load it again and redo the change.`, {
        version: record.version,
      })
    }
    return record
  }
  const changed = (record: GameManifestRecord) => {
    record.version += 1
    record.updatedAt = rt.nowIso()
    record.updatedBy = rt.actor() ?? ''
  }
  const entryOf = (record: GameManifestRecord, appKey: string): GameManifestEntryRecord => {
    const entry = record.entries.find((e) => e.appKey === appKey)
    if (!entry) throw notFound(`Game "${appKey}" is not in the manifest`)
    return entry
  }

  return {
    list: () =>
      rt.call('signed-in', () => {
        ensureLanguageManifests(rt.db, rt.nowIso())
        const order = (m: GameManifestRecord) => (m.purpose === 'language' ? 0 : 1)
        return [...rt.db.gameManifests]
          .sort((a, b) => (a.langCode < b.langCode ? -1 : a.langCode > b.langCode ? 1 : order(a) - order(b) || a.name.localeCompare(b.name, 'en')))
          .map((m) => view(rt.db, m, lists))
          .map(({ entries: _entries, available: _available, ...summary }) => summary)
      }),
    get: (id) => rt.call('signed-in', () => view(rt.db, find(id), lists)),
    addEntry: (id, appKey, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        if (record.entries.some((e) => e.appKey === appKey)) throw refused(409, 'ENTRY_EXISTS', `The manifest already lists "${appKey}".`)
        const game = availableOf(rt.db, record).find((g) => g.appKey === appKey)
        if (!game) throw refused(422, 'NO_LANGUAGE_PACK', `"${appKey}" has no language pack in ${record.langCode}.`)
        const pinOf = (kind: ItemKind) => game.newest.find((n) => n.kind === kind)?.id ?? null
        record.entries.push({ appKey, engine: game.engine, book: game.book, title: null, enabled: true, pins: { engine: pinOf('engine'), core: pinOf('core'), lang: pinOf('lang') } })
        changed(record)
        return view(rt.db, record, lists)
      }),
    removeEntry: (id, appKey, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        entryOf(record, appKey)
        record.entries = record.entries.filter((e) => e.appKey !== appKey)
        changed(record)
        return view(rt.db, record, lists)
      }),
    pin: (id, appKey, kind, itemId, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        const entry = entryOf(record, appKey)
        if (kind === 'core' && entry.book === null) throw badRequest('A game without a book has no book pin')
        const item = rt.db.items.find((i) => i.id === itemId)
        if (!item) throw refused(422, 'UNKNOWN_VERSION', `Version "${itemId}" does not exist.`)
        if (!slotItems(rt.db, kind, entry.engine, entry.book, record.langCode).includes(item)) {
          throw refused(422, 'PIN_WRONG_SLOT', `Version "${itemId}" is not a version of this game's ${kind} part.`)
        }
        if (entry.pins[kind] !== itemId) {
          entry.pins[kind] = itemId
          changed(record)
        }
        return view(rt.db, record, lists)
      }),
  }
}


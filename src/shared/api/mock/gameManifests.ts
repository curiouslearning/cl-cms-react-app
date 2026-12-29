import type { GameManifestsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type {
  AppProblem,
  AvailableGame,
  ChosenPack,
  GameManifest,
  GameManifestEntry,
  GameManifestSummary,
  ItemKind,
  LanguageApp,
  ManifestPart,
  ManifestProblem,
} from '../types'
import {
  byManifestListOrder,
  findCore,
  findEngine,
  findLanguage,
  newUuid,
  type GameManifestEntryRecord,
  type GameManifestRecord,
  type ItemRecord,
  type MockDb,
} from './db'
import { assertInNoGroup } from './groups'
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

const chosen = (item: ItemRecord): ChosenPack => ({ kind: item.kind, id: item.id, version: item.version, size: item.size })

/** List order (the API's spec 029 FR-008): saved orders first, ascending; then title; then app key. */
const byListOrder = (a: LanguageApp, b: LanguageApp): number => {
  if (a.order !== null && b.order === null) return -1
  if (a.order === null && b.order !== null) return 1
  if (a.order !== null && b.order !== null && a.order !== b.order) return a.order - b.order
  const byTitle = a.title.localeCompare(b.title, 'en')
  if (byTitle !== 0) return byTitle
  return a.appKey < b.appKey ? -1 : a.appKey > b.appKey ? 1 : 0
}

/**
 * The automatic app list of a language, as the API's `assembleLanguageApps` builds it: one app per lang pack lineage,
 * with the newest version of each part (the mock has no pack readiness), its problems, and the old override rows
 * (`db.languageAppOverrides`; nothing writes them since Git Issue 124). The start-up change-over makes the language
 * manifests from it; with no override rows it also describes the games a manifest does not list.
 */
export function automaticLanguageApps(db: MockDb, langCode: string, overrides = db.languageAppOverrides): LanguageApp[] {
  const lineages = new Map<string, ItemRecord[]>()
  for (const item of db.items) {
    if (item.kind !== 'lang' || item.langCode !== langCode) continue
    const key = appKeyOf(item.engineSlug, item.bookSlug)
    lineages.set(key, [...(lineages.get(key) ?? []), item])
  }
  const apps: LanguageApp[] = []
  for (const [appKey, versions] of lineages) {
    const lang = newestOf(versions)
    if (lang === undefined) continue
    const { engineSlug, bookSlug } = lang
    const engine = findEngine(db, engineSlug)
    const enginePack = newestOf(slotItems(db, 'engine', engineSlug, bookSlug, langCode))
    const corePack = bookSlug === null ? undefined : newestOf(slotItems(db, 'core', engineSlug, bookSlug, langCode))
    const problems: AppProblem[] = []
    if (engine === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-record' })
    else if (enginePack === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-pack' })
    if (bookSlug !== null && corePack === undefined) problems.push({ code: 'missing-book-pack', bookSlug })
    if (!lang.hasIcon) problems.push({ code: 'missing-icon', pack: { id: lang.id, kind: lang.kind, version: lang.version } })
    const defaultTitle = defaultTitleOf(db, engineSlug, bookSlug)
    const override = overrides.find((o) => o.langCode === langCode && o.appKey === appKey)
    const savedTitle = override?.title?.trim() ?? ''
    const state = override?.state ?? 'on'
    apps.push({
      appKey,
      appId: `${appKey}::${langCode}`,
      engineSlug,
      bookSlug,
      state,
      title: savedTitle === '' ? defaultTitle : savedTitle,
      defaultTitle,
      isDefaultTitle: savedTitle === '',
      order: override?.sortOrder ?? null,
      packs: [enginePack, corePack, lang].filter((i): i is ItemRecord => i !== undefined).map(chosen),
      hasIcon: lang.hasIcon,
      problems,
      visible: state === 'on' && problems.length === 0,
    })
  }
  return apps.sort(byListOrder)
}

/**
 * Each language without a language manifest gets one, as the API's start-up step makes it (API DEVSPEC 39.4): by
 * `system`, named after the language, one game per app of its automatic list that is not removed, in the list's order,
 * with the saved title, on when its state is `on`, each part pinned to the version the list chose.
 */
export function ensureLanguageManifests(db: MockDb, now: string): void {
  // Git Issue 122: the change-over keeps what each language ships (Production, or the seed's state); later ones start in Development.
  const changeOver = db.manifestChangeOver
  db.manifestChangeOver = null
  for (const language of db.languages) {
    if (db.gameManifests.some((m) => m.purpose === 'language' && m.langCode === language.code)) continue
    const entries: GameManifestEntryRecord[] = automaticLanguageApps(db, language.code)
      .filter((app) => app.state !== 'removed')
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
      state: changeOver === null ? 'development' : (changeOver[language.code] ?? 'production'),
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

/**
 * The games of a language's language manifest as the manifest routes show them (made first if it is missing): what the
 * API's app list has been since its Git Issue 121, so the asset set (CLT-130) checks these games.
 */
export function languageManifestGames(db: MockDb, langCode: string, now: string, lists: MockRequirementLists): GameManifestEntry[] {
  ensureLanguageManifests(db, now)
  const record = db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === langCode)
  return record ? record.entries.map((e, i) => entryView(db, record, e, i, lists)) : []
}

export function defaultTitleOf(db: MockDb, engine: string, book: string | null): string {
  return book === null ? (findEngine(db, engine)?.title ?? engine) : (findCore(db, engine, book)?.title ?? book)
}

/** The version an entry pins for `kind`, when it still exists. */
function pinnedItem(db: MockDb, entry: GameManifestEntryRecord, kind: ItemKind): ItemRecord | undefined {
  const id = entry.pins[kind]
  return id === null ? undefined : db.items.find((i) => i.id === id)
}

/** A game's problems, as the API lists them: a pin whose version is gone, then the runtime, the book pack and the icon. */
function entryProblems(db: MockDb, entry: GameManifestEntryRecord): ManifestProblem[] {
  const problems: ManifestProblem[] = partsOf(entry.book).flatMap((kind): ManifestProblem[] => {
    const pinId = entry.pins[kind]
    return pinId !== null && pinnedItem(db, entry, kind) === undefined ? [{ code: 'pinned-version-missing', kind, itemId: pinId }] : []
  })
  if (findEngine(db, entry.engine) === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-record' })
  else if (entry.pins.engine === null) problems.push({ code: 'missing-runtime', missing: 'engine-pack' })
  if (entry.book !== null && entry.pins.core === null) problems.push({ code: 'missing-book-pack', bookSlug: entry.book })
  const lang = pinnedItem(db, entry, 'lang')
  if (lang && !lang.hasIcon) problems.push({ code: 'missing-icon', pack: { id: lang.id, kind: lang.kind, version: lang.version } })
  return problems
}

/**
 * Git Issue 148: the games of a manifest that ship (on, no problem), with their titles and the versions they pin, in
 * the manifest's order: what the API's Publish sends for a language manifest since its Git Issue 121.
 */
export function shippingGames(db: MockDb, record: GameManifestRecord): { appId: string; title: string; itemIds: string[] }[] {
  return record.entries
    .filter((entry) => entry.enabled && entryProblems(db, entry).length === 0)
    .map((entry) => ({
      appId: `${entry.appKey}::${record.langCode}`,
      title: entry.title ?? defaultTitleOf(db, entry.engine, entry.book),
      itemIds: [entry.pins.engine, entry.pins.core, entry.pins.lang].filter((id): id is string => id !== null),
    }))
}

function entryView(db: MockDb, record: GameManifestRecord, entry: GameManifestEntryRecord, index: number, lists: MockRequirementLists): GameManifestEntry {
  const problems = entryProblems(db, entry)
  const parts: ManifestPart[] = partsOf(entry.book).map((kind) => {
    const item = pinnedItem(db, entry, kind)
    const newest = newestOf(slotItems(db, kind, entry.engine, entry.book, record.langCode))
    return {
      kind,
      pinned: item ? { id: item.id, version: item.version, ready: true } : null,
      newest: newest ? { id: newest.id, version: newest.version } : null,
      newerAvailable: item !== undefined && newest !== undefined && newest.version > item.version,
    }
  })
  const lang = pinnedItem(db, entry, 'lang')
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
    state: record.state,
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

/** Git Issue 122: the API answers promote and move back without the per-game checks (`view(stored)`); only a read with them has them. */
const withoutChecks = (manifest: GameManifest): GameManifest => ({ ...manifest, entries: manifest.entries.map((e) => ({ ...e, check: null })) })

const refused = (status: number, code: string, message: string, details?: unknown) => new ApiError(message, status, { code, details })

/**
 * Git Issue 123: the API's manifest routes (its Git Issue 121, DEVSPEC 39) in memory: list, read with checks, and the
 * writes, each with `expectedVersion` (Git Issue 116 adds create, rename/describe, delete, on/off and title, order; Git Issue 122
 * the state, promote and move back, and refuses changes in QA). The mock's Apps tab writes the language manifest too
 * (`mock/languageApps.ts`, Git Issue 124), and deleting a version checks only the manifests already made.
 */
export function mockGameManifests(rt: MockRuntime, lists: MockRequirementLists): GameManifestsApi {
  const find = (id: string): GameManifestRecord => {
    ensureLanguageManifests(rt.db, rt.nowIso())
    const record = rt.db.gameManifests.find((m) => m.id === id)
    if (!record) throw notFound(`Manifest "${id}" not found`)
    return record
  }
  /**
   * Finds the manifest, refuses one in QA (Git Issue 122: 409 `MANIFEST_IN_QA`, before the version, as the API does)
   * and checks `expectedVersion` (409 `MANIFEST_CHANGED` with the current version).
   */
  const forWrite = (id: string, expectedVersion: number): GameManifestRecord => {
    const record = find(id)
    if (record.state === 'qa') {
      throw refused(409, 'MANIFEST_IN_QA', 'This manifest is in QA and cannot be changed: move it back to development first', { state: record.state })
    }
    if (record.version !== expectedVersion) {
      throw refused(409, 'MANIFEST_CHANGED', `The manifest changed: it is at version ${String(record.version)}. Load it again and redo the change.`, {
        version: record.version,
      })
    }
    return record
  }
  /** Git Issue 122: the state first, then the version, as the API's promote and move back check them. */
  const forStateChange = (id: string, expectedVersion: number, from: 'development' | 'qa'): GameManifestRecord => {
    const record = find(id)
    if (record.state !== from) {
      const [code, verb] = from === 'development' ? ['MANIFEST_NOT_IN_DEVELOPMENT', 'promoted'] : ['MANIFEST_NOT_IN_QA', 'moved back']
      throw refused(409, code, `Only a manifest in ${from} can be ${verb}; this one is in ${record.state}`, { state: record.state })
    }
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
        return [...rt.db.gameManifests]
          .sort(byManifestListOrder)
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
    create: (input) =>
      rt.call('editor', () => {
        const language = findLanguage(rt.db, input.langCode)
        if (!language) throw notFound(`Unknown language "${input.langCode}"`)
        if (input.purpose === 'language') throw refused(422, 'LANGUAGE_PURPOSE', 'A language has exactly one language manifest, made with it.')
        if (language.status === 'retired') throw refused(409, 'LANGUAGE_RETIRED', `${language.displayName} is retired.`)
        const name = input.name.trim()
        if (name === '') throw badRequest('name: required')
        const now = rt.nowIso()
        const who = rt.actor() ?? ''
        const record: GameManifestRecord = {
          id: newUuid(rt.db),
          purpose: input.purpose,
          state: 'development',
          langCode: input.langCode,
          name,
          description: input.description ?? '',
          version: 1,
          entries: [],
          createdAt: now,
          createdBy: who,
          updatedAt: now,
          updatedBy: who,
        }
        ensureLanguageManifests(rt.db, now)
        rt.db.gameManifests.push(record)
        return view(rt.db, record, lists)
      }),
    update: (id, change, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        const name = change.name?.trim() ?? record.name
        if (name === '') throw badRequest('name: required')
        const description = change.description ?? record.description
        if (name !== record.name || description !== record.description) {
          record.name = name
          record.description = description
          changed(record)
        }
        return view(rt.db, record, lists)
      }),
    remove: (id, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        if (record.purpose === 'language') throw refused(409, 'LANGUAGE_MANIFEST', "A language manifest can't be deleted.")
        assertInNoGroup(rt.db, id)
        rt.db.gameManifests = rt.db.gameManifests.filter((m) => m.id !== id)
      }),
    changeEntry: (id, appKey, change, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        const entry = entryOf(record, appKey)
        const title = change.title === undefined ? entry.title : change.title === null || change.title.trim() === '' ? null : change.title.trim()
        const enabled = change.enabled ?? entry.enabled
        if (title !== entry.title || enabled !== entry.enabled) {
          entry.title = title
          entry.enabled = enabled
          changed(record)
        }
        return view(rt.db, record, lists)
      }),
    promote: (id, expectedVersion) =>
      rt.call('editor', () => {
        const record = forStateChange(id, expectedVersion, 'development')
        // The cross-check (R-28 revised): every game that would ship passes its asset check.
        const checked = view(rt.db, record, lists)
        const failing = checked.entries.filter((e) => e.visible && (e.check?.status === 'blocking' || e.check?.status === 'check-failed'))
        if (failing.length > 0) {
          throw refused(
            409,
            'CROSS_CHECK_FAILED',
            `${String(failing.length)} game(s) that would ship do not pass their asset check; fix the library or switch them off, then promote again`,
            { games: failing.map((e) => ({ appKey: e.appKey, status: e.check?.status, message: e.check?.message ?? null })) },
          )
        }
        if (checked.visibleCount === 0) {
          throw refused(422, 'NOTHING_TO_PROMOTE', 'No game of this manifest would ship (each is off or has a problem): a QA build would have nothing to load')
        }
        record.state = 'qa'
        return withoutChecks(view(rt.db, record, lists))
      }),
    demote: (id, expectedVersion) =>
      rt.call('editor', () => {
        const record = forStateChange(id, expectedVersion, 'qa')
        record.state = 'development'
        return withoutChecks(view(rt.db, record, lists))
      }),
    order: (id, appKeys, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        const byKey = new Map(record.entries.map((e) => [e.appKey, e]))
        if (appKeys.length !== byKey.size || new Set(appKeys).size !== appKeys.length || appKeys.some((k) => !byKey.has(k))) {
          throw badRequest('appKeys: must name every game of the manifest exactly once')
        }
        const ordered = appKeys.flatMap((k) => byKey.get(k) ?? [])
        if (ordered.some((e, i) => e !== record.entries[i])) {
          record.entries = ordered
          changed(record)
        }
        return view(rt.db, record, lists)
      }),
  }
}


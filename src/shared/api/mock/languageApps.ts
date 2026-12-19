import type { LanguageAppsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { AppProblem, ChosenPack, LanguageApp, LanguageAppList } from '../types'
import { findCore, findEngine, findLanguage, type ItemRecord, type LanguageAppOverrideRecord, type MockDb } from './db'
import { badRequest, notFound, type MockRuntime } from './runtime'

const appKeyOf = (engineSlug: string, bookSlug: string | null) => (bookSlug === null ? engineSlug : `${engineSlug}:${bookSlug}`)

/** The newest version of each lineage stands in for the API's `pickLiveVersion` (the mock has no pack readiness). */
const newest = (items: readonly ItemRecord[]): ItemRecord | undefined =>
  items.reduce<ItemRecord | undefined>((best, i) => (best === undefined || i.version > best.version ? i : best), undefined)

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

/** The language's apps, built as the API builds them: one app per lang pack lineage, with its packs and problems. */
export function buildLanguageApps(db: MockDb, langCode: string): LanguageAppList {
  const lineages = new Map<string, ItemRecord[]>()
  for (const item of db.items) {
    if (item.kind !== 'lang' || item.langCode !== langCode) continue
    const key = appKeyOf(item.engineSlug, item.bookSlug)
    lineages.set(key, [...(lineages.get(key) ?? []), item])
  }
  const apps: LanguageApp[] = []
  for (const [appKey, versions] of lineages) {
    const lang = newest(versions)
    if (lang === undefined) continue
    const { engineSlug, bookSlug } = lang
    const engine = findEngine(db, engineSlug)
    const enginePack = newest(db.items.filter((i) => i.kind === 'engine' && i.engineSlug === engineSlug))
    const corePack =
      bookSlug === null ? undefined : newest(db.items.filter((i) => i.kind === 'core' && i.engineSlug === engineSlug && i.bookSlug === bookSlug))
    const problems: AppProblem[] = []
    if (engine === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-record' })
    else if (enginePack === undefined) problems.push({ code: 'missing-runtime', missing: 'engine-pack' })
    if (bookSlug !== null && corePack === undefined) problems.push({ code: 'missing-book-pack', bookSlug })
    if (!lang.hasIcon) problems.push({ code: 'missing-icon', pack: { id: lang.id, kind: lang.kind, version: lang.version } })
    const defaultTitle =
      bookSlug === null ? (engine?.title ?? engineSlug) : (findCore(db, engineSlug, bookSlug)?.title ?? bookSlug)
    const override = db.languageAppOverrides.find((o) => o.langCode === langCode && o.appKey === appKey)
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
  apps.sort(byListOrder)
  return { langCode, apps, visibleCount: apps.filter((a) => a.visible).length }
}

/**
 * Spec 024: the language-app routes of CLT-213, in memory. Overrides follow the API: a row only while it differs from
 * the default (state `on`, no title, no order); an unknown language or app is 404, except that a removed app can always
 * be set back to `on`; an order must name every app that is not removed exactly once (400 otherwise, nothing changes).
 */
export function mockLanguageApps(rt: MockRuntime): LanguageAppsApi {
  const language = (code: string) => {
    if (!findLanguage(rt.db, code)) throw notFound(`Language "${code}" not found`)
  }
  /** Git Issue 122: the Apps tab changes the language manifest, which the API refuses while it is in QA (409 `MANIFEST_IN_QA`). */
  const changeable = (code: string) => {
    language(code)
    // A language manifest not made yet gets the change-over's state when it is (the manifest routes make it on first read).
    const manifest = rt.db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === code)
    const state = manifest ? manifest.state : (rt.db.manifestChangeOver?.[code] ?? null)
    if (state === 'qa') {
      throw new ApiError('This manifest is in QA and cannot be changed: move it back to development first', 409, { code: 'MANIFEST_IN_QA', details: { state: 'qa' } })
    }
  }
  const appOf = (code: string, appKey: string): LanguageApp => {
    const found = buildLanguageApps(rt.db, code).apps.find((a) => a.appKey === appKey)
    if (!found) throw notFound(`App "${appKey}" not found in language "${code}"`)
    return found
  }
  /** Writes (or deletes) the override of one app, keeping only what differs from the default. */
  const save = (code: string, appKey: string, change: Partial<Omit<LanguageAppOverrideRecord, 'langCode' | 'appKey'>>) => {
    const rows = rt.db.languageAppOverrides
    const index = rows.findIndex((o) => o.langCode === code && o.appKey === appKey)
    const fallback: Omit<LanguageAppOverrideRecord, 'updatedBy' | 'updatedAt'> = { langCode: code, appKey, state: 'on', title: null, sortOrder: null }
    const current = rows[index] ?? fallback
    const next: LanguageAppOverrideRecord = { ...current, ...change, updatedBy: rt.actor() ?? '', updatedAt: rt.nowIso() }
    const isDefault = next.state === 'on' && next.title === null && next.sortOrder === null
    if (index >= 0) rows.splice(index, 1)
    if (!isDefault) rows.push(next)
  }

  return {
    list: (code) =>
      rt.call('signed-in', () => {
        language(code)
        return buildLanguageApps(rt.db, code)
      }),
    setState: (code, appKey, state) =>
      rt.call('editor', () => {
        changeable(code)
        // The API: a key that is neither in the list nor has an override is 404, but a removed app can always be set
        // back to on, even one whose lang pack is gone (T015).
        const hasOverride = rt.db.languageAppOverrides.some((o) => o.langCode === code && o.appKey === appKey)
        if (!(state === 'on' && hasOverride)) appOf(code, appKey)
        save(code, appKey, { state })
        return buildLanguageApps(rt.db, code)
      }),
    setTitle: (code, appKey, title) =>
      rt.call('editor', () => {
        changeable(code)
        appOf(code, appKey)
        // The API checks the length of the title as sent, before trimming (T015).
        if (title !== null && title.length > 200) throw badRequest('title: at most 200 characters')
        const trimmed = title?.trim() ?? ''
        save(code, appKey, { title: trimmed === '' ? null : trimmed })
        return buildLanguageApps(rt.db, code)
      }),
    setOrder: (code, appKeys) =>
      rt.call('editor', () => {
        changeable(code)
        const listed = buildLanguageApps(rt.db, code).apps.filter((a) => a.state !== 'removed')
        const known = new Set(listed.map((a) => a.appKey))
        const named = new Set(appKeys)
        if (named.size !== appKeys.length || named.size !== known.size || appKeys.some((k) => !known.has(k))) {
          throw badRequest('appKeys must name each app of the language that is not removed exactly once')
        }
        appKeys.forEach((appKey, i) => {
          const app = listed.find((a) => a.appKey === appKey)
          if (app && app.order !== i + 1) save(code, appKey, { sortOrder: i + 1 })
        })
        return buildLanguageApps(rt.db, code)
      }),
    reset: (code, appKey) =>
      rt.call('editor', () => {
        changeable(code)
        appOf(code, appKey)
        rt.db.languageAppOverrides = rt.db.languageAppOverrides.filter((o) => !(o.langCode === code && o.appKey === appKey))
      }),
  }
}

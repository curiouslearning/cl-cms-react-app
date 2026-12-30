import type { RequirementsApi } from '../CmsApi'
import type {
  LanguageAppAssetCheck,
  RequirementCheck,
  RequirementListSource,
  RequirementLogEntry,
  RequirementRule,
  RequirementScope,
  RequirementVersion,
  RequirementsSummary,
} from '../types'
import { findLanguage } from './db'
import { languageManifestGames } from './gameManifests'
import { referencedAssets } from './library'
import { badRequest, notFound, type MockRuntime } from './runtime'

const keyOf = (scope: RequirementScope) => `${scope.engineSlug}/${scope.coreSlug ?? ''}`

/** CLT-130: the estimate's note, as the API words it. */
const ESTIMATE_NOTE =
  "Library assets only. Audio the library has no type for yet (such as Feed The Monster's feedback audio) stays in the language packs and is not counted."

/** A list in use, or a dry run's unsaved one. */
interface Listed {
  readonly revision: number | null
  readonly source: RequirementListSource
  readonly rules: readonly RequirementRule[]
}

/** As the API (D2): a book rule takes the place of the game's rule with the same key; the book's other rules are added. */
function mergeRules(engine: readonly RequirementRule[], core: readonly RequirementRule[]) {
  const byKey = new Map(core.map((rule) => [rule.key, rule]))
  const engineKeys = new Set(engine.map((rule) => rule.key))
  return [
    ...engine.map((rule) => {
      const replacement = byKey.get(rule.key)
      return replacement ? { rule: replacement, origin: 'core' as const, replaces: true } : { rule, origin: 'engine' as const, replaces: false }
    }),
    ...core.filter((rule) => !engineKeys.has(rule.key)).map((rule) => ({ rule, origin: 'core' as const, replaces: false })),
  ]
}

/** What other mock namespaces read of the requirements, outside an API call (Git Issue #46: the activity library). */
export interface MockRequirementLists {
  /** The active list of an engine (`coreSlug` null) or a book; null when it has none (the mock has no built-in draft). */
  inForce(scope: RequirementScope): RequirementsSummary | null
  /** One app's check in a language against the engine's and the book's lists in force (CLT-130's shape). */
  appCheck(scope: RequirementScope, language: string, app: { readonly appId: string; readonly title: string }): LanguageAppAssetCheck
  /** Git Issue 41: the engine's and the book's rules in force, merged; null when neither has a list. */
  rules(scope: RequirementScope): readonly RequirementRule[] | null
}

/**
 * In-memory requirements (CLT-129): the API namespace, and its lists for other mock namespaces. PIN: the mock keeps
 * versions, activation and the log, but its check doesn't read the mock library: every rule reports 0 matching items.
 */
export function createMockRequirements(rt: MockRuntime): { readonly api: RequirementsApi; readonly lists: MockRequirementLists } {
  const versions = new Map<string, RequirementVersion[]>()
  const log = new Map<string, RequirementLogEntry[]>()

  const of = (scope: RequirementScope) => versions.get(keyOf(scope)) ?? []
  const activeOf = (scope: RequirementScope) => of(scope).find((v) => v.active)

  const ensure = (scope: RequirementScope) => {
    if (!rt.db.engines.some((e) => e.slug === scope.engineSlug)) throw notFound(`Unknown engine "${scope.engineSlug}"`)
    // As the API: a book counts once it has been uploaded (N7).
    const uploaded = rt.db.items.some((i) => i.kind === 'core' && i.engineSlug === scope.engineSlug && i.bookSlug === scope.coreSlug)
    if (scope.coreSlug !== null && !uploaded) throw notFound(`Unknown book "${scope.coreSlug}" for engine "${scope.engineSlug}"`)
  }

  const activate = (scope: RequirementScope, revision: number) => {
    const previous = activeOf(scope)?.revision ?? null
    versions.set(
      keyOf(scope),
      of(scope).map((v) => ({ ...v, active: v.revision === revision })),
    )
    if (previous !== revision) {
      log.set(keyOf(scope), [
        { action: 'activated', at: rt.nowIso(), by: rt.user?.email ?? '', revision, previousRevision: previous },
        ...(log.get(keyOf(scope)) ?? []),
      ])
    }
  }

  const store = (scope: RequirementScope, note: string, rules: readonly RequirementRule[], source: RequirementVersion['source']) => {
    const revision = (of(scope)[0]?.revision ?? 0) + 1
    const saved: RequirementVersion = {
      ...scope,
      revision,
      note,
      rules,
      source,
      active: false,
      savedAt: rt.nowIso(),
      savedBy: rt.user?.email ?? '',
    }
    versions.set(keyOf(scope), [saved, ...of(scope)])
    log.set(keyOf(scope), [
      { action: 'saved', at: saved.savedAt, by: saved.savedBy, revision, source, note },
      ...(log.get(keyOf(scope)) ?? []),
    ])
    // Only a list's first version activates itself, and never one from a ZIP (as the API does).
    if (revision === 1 && source !== 'package') activate(scope, revision)
    return of(scope)[0] ?? saved
  }

  const listed = (version: RequirementVersion): Listed => ({ revision: version.revision, source: version.source, rules: version.rules })

  /** As the API (finding 15): an unknown language is an error, and no list in use is an answer. */
  const checkOf = (scope: RequirementScope, language: string, engine: Listed | null, core: Listed | null): RequirementCheck => {
    if (!findLanguage(rt.db, language)) throw notFound(`Unknown language "${language}"`)
    const ref = (list: Listed | null) => list && { revision: list.revision, source: list.source }
    if (engine === null && core === null) {
      return { ...scope, languageCode: language, engineList: null, coreList: null, status: 'no-requirements', rules: [] }
    }
    const results = mergeRules(engine?.rules ?? [], core?.rules ?? []).map(({ rule, origin, replaces }) => ({
      key: rule.key,
      label: rule.label,
      assetType: rule.assetType,
      needed: rule.minCount,
      allMustPass: rule.allMustPass ?? false,
      matching: 0,
      passing: 0,
      short: rule.minCount,
      status: rule.minCount > 0 ? ('blocking' as const) : ('complete' as const),
      failures: [],
      origin,
      replaces,
      note: null,
    }))
    return {
      ...scope,
      languageCode: language,
      engineList: ref(engine),
      coreList: ref(core),
      status: results.some((r) => r.status === 'blocking') ? 'blocking' : 'complete',
      rules: results,
    }
  }

  const lists: MockRequirementLists = {
    inForce: (scope) => {
      const active = activeOf(scope)
      return active ? { source: active.source, revision: active.revision, ruleCount: active.rules.length } : null
    },
    rules: (scope) => {
      const engine = activeOf({ engineSlug: scope.engineSlug, coreSlug: null })
      const core = scope.coreSlug === null ? undefined : activeOf(scope)
      return engine || core ? mergeRules(engine?.rules ?? [], core?.rules ?? []).map(({ rule }) => rule) : null
    },
    appCheck: (scope, language, app) => {
      const engine = activeOf({ engineSlug: scope.engineSlug, coreSlug: null })
      const core = scope.coreSlug === null ? undefined : activeOf(scope)
      const check = checkOf(scope, language, engine ? listed(engine) : null, core ? listed(core) : null)
      return {
        appId: app.appId,
        engine: scope.engineSlug,
        book: scope.coreSlug,
        title: app.title,
        status: check.status,
        message: null,
        rules: check.rules.map(({ key, label, assetType, needed, matching, passing, short, status, note }) => ({
          key,
          label,
          assetType,
          needed,
          matching,
          passing,
          short,
          status,
          note,
          failing: [],
        })),
      }
    },
  }

  const api: RequirementsApi = {
    get: (scope) =>
      rt.call('signed-in', () => {
        const active = activeOf(scope)
        if (!active) throw notFound('No requirements yet')
        return { ...active, savedAt: active.savedAt, savedBy: active.savedBy }
      }),
    versions: (scope) =>
      rt.call('signed-in', () => {
        ensure(scope)
        return of(scope).map(({ rules, ...summary }) => ({ ...summary, ruleCount: rules.length }))
      }),
    version: (scope, revision) =>
      rt.call('signed-in', () => {
        const found = of(scope).find((v) => v.revision === revision)
        if (!found) throw notFound(`No version ${String(revision)}`)
        return found
      }),
    save: (scope, input) =>
      rt.call('admin', () => {
        ensure(scope)
        const latest = of(scope)[0]?.revision ?? null
        if (latest !== input.baseRevision) throw badRequest('The list changed since you started; reload and try again')
        return store(scope, input.note, input.rules, 'admin')
      }),
    activate: (scope, revision) =>
      rt.call('admin', () => {
        if (!of(scope).some((v) => v.revision === revision)) throw notFound(`No version ${String(revision)}`)
        activate(scope, revision)
        const found = of(scope).find((v) => v.revision === revision)
        if (!found) throw notFound(`No version ${String(revision)}`)
        return found
      }),
    log: (scope) => rt.call('signed-in', () => log.get(keyOf(scope)) ?? []),
    check: (scope, language) =>
      rt.call('signed-in', () => {
        ensure(scope)
        const engine = activeOf({ engineSlug: scope.engineSlug, coreSlug: null })
        const core = scope.coreSlug === null ? undefined : activeOf(scope)
        return checkOf(scope, language, engine ? listed(engine) : null, core ? listed(core) : null)
      }),
    dryRun: (scope, language, rules) =>
      rt.call('admin', () => {
        ensure(scope)
        const unsaved: Listed = { revision: null, source: 'dry-run', rules }
        if (scope.coreSlug === null) return checkOf(scope, language, unsaved, null)
        const engine = activeOf({ engineSlug: scope.engineSlug, coreSlug: null })
        return checkOf(scope, language, engine ? listed(engine) : null, unsaved)
      }),
    importFile: (scope, file) =>
      rt.call('admin', () => {
        ensure(scope)
        const rules = (file as { rules?: unknown }).rules
        if (!Array.isArray(rules)) throw badRequest('rules: expected an array')
        return { ...store(scope, 'Imported', rules as RequirementRule[], 'import'), created: true }
      }),
    // CLT-130, as the API: the check of each game of the language manifest that ships, and the library items live
    // content points at. PIN: the check matches no library item (above), so no item comes from the apps' rules.
    languageAssets: (language) =>
      rt.call('signed-in', () => {
        const found = findLanguage(rt.db, language)
        if (!found) throw notFound(`Unknown language "${language}"`)
        const shipped = languageManifestGames(rt.db, language, rt.nowIso(), lists).filter((game) => game.visible)
        const apps = shipped.map((game) => lists.appCheck({ engineSlug: game.engine, coreSlug: game.book }, language, game))
        const assets = referencedAssets(rt.db, language)
        const bytes = assets.reduce((sum, a) => sum + (a.size ?? 0), 0)
        return {
          langCode: language,
          published: found.status === 'active' && shipped.length > 0,
          assets,
          estimate: { bytes, unknownSizes: 0, note: ESTIMATE_NOTE },
          apps,
        }
      }),
  }
  return { api, lists }
}

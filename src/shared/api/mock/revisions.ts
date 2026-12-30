import type { RevisionsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type {
  LiveRevision,
  Revision,
  RevisionAppChange,
  RevisionDetail,
  RevisionLanguageChange,
  RevisionListItem,
  RevisionPreview,
  RevisionWarning,
  VersionProvenance,
} from '../types'
import { languageManifestState, type MockDb, type MockRevisionApp, type MockRevisionFailure } from './db'
import { ensureLanguageManifests, shippingGames } from './gameManifests'
import { provenanceOf } from './library'
import type { MockRuntime } from './runtime'

const NOTHING_TO_PUBLISH = 'Nothing to publish: make at least one language Active and give it an app whose packs are ready.'

/**
 * Whether a refusal records a failed revision and sends its number (the contract): `PUBLISH_TAKEN_OVER`, every 422 and
 * every 503 do; 400, 401, 403, 415 and `PUBLISH_RUNNING` create none.
 */
const takesRevision = (failure: MockRevisionFailure) =>
  failure.code === 'PUBLISH_TAKEN_OVER' || failure.status === 422 || failure.status === 503

/** The next revision number: every attempt takes one, failed ones too (the API's spec 032). */
const nextNumber = (rt: MockRuntime) => Math.max(0, ...rt.db.revisions.list.map((r) => r.number)) + 1

/** A revision as the API sends it outside the history: without the history's `error`. */
function toRevision({ error: _error, ...revision }: RevisionListItem): Revision {
  return revision
}

/** The running publish as the history lists it: the API stores its row when it starts (Git Issue 182). */
function runningRow(db: MockDb): RevisionListItem[] {
  const running = db.revisions.running
  if (running === null) return []
  const { number, startedBy, startedAt } = running
  return [{ number, state: 'running', startedBy, startedAt, finishedAt: null, summary: null, warnings: [], rollbackOf: null, error: null }]
}

/** The live revision: the published one with the highest number (Git Issue 111 reads it too). */
export function liveOf(db: MockDb): RevisionListItem | null {
  return db.revisions.list.reduce<RevisionListItem | null>(
    (best, r) => (r.state === 'published' && (best === null || r.number > best.number) ? r : best),
    null,
  )
}

/**
 * What a publish now would ship, as the API's Publish since its Git Issue 121 (Git Issue 148): the games that ship of
 * each Active language's language manifest, skipping one in Development (Git Issue 122), with the versions they pin.
 * The apps are sorted by language, then app id; `itemIds` are the versions that become live.
 */
function nextPublish(db: MockDb, now: string): { apps: MockRevisionApp[]; itemIds: string[] } {
  ensureLanguageManifests(db, now)
  const apps: MockRevisionApp[] = []
  const itemIds = new Set<string>()
  for (const language of db.languages) {
    if (language.status !== 'active') continue
    const manifest = db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === language.code)
    if (manifest === undefined || manifest.state === 'development') continue
    for (const game of shippingGames(db, manifest)) {
      apps.push({ langCode: language.code, appId: game.appId, title: game.title, itemIds: game.itemIds })
      for (const id of game.itemIds) itemIds.add(id)
    }
  }
  apps.sort((a, b) => a.langCode.localeCompare(b.langCode) || a.appId.localeCompare(b.appId))
  return { apps, itemIds: [...itemIds] }
}

const languagesOf = (apps: readonly MockRevisionApp[]) => [...new Set(apps.map((a) => a.langCode))].sort()

const summaryOf = (apps: readonly MockRevisionApp[]) => ({ languageCount: languagesOf(apps).length, appCount: apps.length })

const appChange = (app: MockRevisionApp, change: RevisionAppChange['change'], from?: MockRevisionApp): RevisionAppChange => ({
  appId: app.appId,
  title: app.title,
  change,
  titleChange: from && from.title !== app.title ? { from: from.title, to: app.title } : null,
  packs: [],
  fields: [],
})

/** Spec 025: languages and apps added, dropped or retitled since the live revision (the mock's part of the API's diff). */
function diff(db: MockDb, before: readonly MockRevisionApp[], after: readonly MockRevisionApp[]): RevisionLanguageChange[] {
  const codes = [...new Set([...languagesOf(before), ...languagesOf(after)])].sort()
  return codes.flatMap((langCode): RevisionLanguageChange[] => {
    const old = before.filter((a) => a.langCode === langCode)
    const now = after.filter((a) => a.langCode === langCode)
    const base = { langCode, fields: [], order: null }
    if (old.length === 0) return [{ ...base, change: 'added', reason: null, apps: now.map((a) => appChange(a, 'added')) }]
    if (now.length === 0) {
      const language = db.languages.find((l) => l.code === langCode)
      const reason =
        language === undefined
          ? 'deleted'
          : language.status !== 'active'
            ? 'not-active'
            : languageManifestState(db, langCode) === 'development'
              ? 'manifest-in-development'
              : 'no-visible-apps'
      return [{ ...base, change: 'dropped', reason, apps: old.map((a) => appChange(a, 'dropped')) }]
    }
    const apps = [
      ...now.flatMap((a) => {
        const was = old.find((o) => o.appId === a.appId)
        if (was === undefined) return [appChange(a, 'added')]
        return was.title === a.title ? [] : [appChange(a, 'changed', was)]
      }),
      ...old.filter((o) => !now.some((a) => a.appId === o.appId)).map((a) => appChange(a, 'dropped')),
    ]
    return apps.length === 0 ? [] : [{ ...base, change: 'changed', reason: null, apps }]
  })
}

/** Spec 025: the files a revision wrote, in write order (language files, then the index). */
function filesOf(number: number, apps: readonly MockRevisionApp[]) {
  const languages = languagesOf(apps)
  return [
    ...languages.map((code) => ({
      path: `static/v2/languages/${code}.json`,
      json: { revision: number, apps: apps.filter((a) => a.langCode === code).map((a) => ({ id: a.appId, title: a.title })) },
    })),
    { path: 'static/v2/index.json', json: { revision: number, languages: languages.map((code) => ({ code })) } },
  ]
}

/** What a publish now would change (spec 025), or the staged preview; Git Issue 111 reads it too. */
export function previewOf(db: MockDb, now: string): RevisionPreview {
  if (db.revisions.preview) return db.revisions.preview
  const live = liveOf(db)
  const before = live ? (db.revisions.files[String(live.number)] ?? []) : []
  const after = nextPublish(db, now).apps
  const changes = diff(db, before, after)
  return {
    comparedTo: live ? { number: live.number, rollbackOf: live.rollbackOf } : null,
    summary: summaryOf(after),
    anythingToPublish: after.length > 0 && changes.length > 0,
    changes,
    problems: [],
  }
}

/** Git Issue 58: the newest published revision that sent a version (or `revision`, a 404 when it did not), and what it was made from. */
export function shippedVersion(db: MockDb, itemId: string, options: { readonly revision?: number; readonly langCode?: string }): VersionProvenance['published'] {
  const appsOf = (number: number) => (db.revisions.files[String(number)] ?? []).filter((a) => a.itemIds.includes(itemId))
  const found = db.revisions.list
    .filter((r) => r.state === 'published' && appsOf(r.number).length > 0 && (options.revision === undefined || r.number === options.revision))
    .sort((a, b) => b.number - a.number)[0]
  if (!found) {
    if (options.revision === undefined) return null
    throw new ApiError(`Revision ${String(options.revision)} did not ship this version`, 404, { code: 'NOT_FOUND' })
  }
  const apps = appsOf(found.number)
  const codes = languagesOf(apps).filter((code) => options.langCode === undefined || code === options.langCode)
  const languages = codes.map((langCode) => {
    const record = db.revisions.provenance[String(found.number)]?.find((p) => p.langCode === langCode)
    const reviewStates = { notReviewed: 0, aiChecked: 0, nativeReviewed: 0, problemFound: 0 }
    for (const asset of record?.assets ?? []) reviewStates[asset.review.state] += 1
    return {
      langCode,
      apps: apps.filter((a) => a.langCode === langCode).map((a) => a.appId),
      record: record
        ? {
            snapshotId: record.assets.length > 0 ? record.snapshotId : null,
            assetsTotal: record.assets.length,
            reviewStates,
            assets: codes.length === 1 ? record.assets : null,
          }
        : null,
    }
  })
  return { revision: found.number, publishedAt: found.finishedAt ?? found.startedAt, rollbackOf: found.rollbackOf, live: liveOf(db)?.number === found.number, languages }
}

/**
 * The v2 Publish, in memory (spec 021), with its preview, history and rollback (spec 025). An "app" is a game of an
 * Active language's language manifest that ships, with the versions it pins (Git Issue 148); a language counts when it
 * has one. Publishing is instant; a test sets `running`, `nextFailure` or a staged `preview` to see the other outcomes.
 */
export function mockRevisions(rt: MockRuntime): RevisionsApi {
  const fail = (status: number, code: string, message: string, details: Readonly<Record<string, unknown>>): never => {
    throw new ApiError(message, status, { code, details })
  }

  const recordFailed = (number: number, startedAt: string, error: { code: string; message: string }, rollbackOf: number | null) => {
    const startedBy = rt.actor() ?? ''
    rt.db.revisions.list.push({ number, state: 'failed', startedBy, startedAt, finishedAt: rt.nowIso(), summary: null, warnings: [], rollbackOf, error })
  }

  const refuseWhileRunning = () => {
    const running = rt.db.revisions.running
    if (running) fail(409, 'PUBLISH_RUNNING', `A publish by ${running.startedBy} is already running.`, { ...running })
  }

  /** Answers an injected refusal once, recording a failed revision where the API does. */
  const failIfSet = (number: number, startedAt: string, rollbackOf: number | null) => {
    const failure = rt.db.revisions.nextFailure
    if (!failure) return
    rt.db.revisions.nextFailure = null
    if (!takesRevision(failure)) fail(failure.status, failure.code, failure.message, { ...failure.details })
    recordFailed(number, startedAt, { code: failure.code, message: failure.message }, rollbackOf)
    fail(failure.status, failure.code, failure.message, { revision: number, ...failure.details })
  }

  /** Records a published revision and its apps. */
  const record = (revision: Revision, apps: readonly MockRevisionApp[]): Revision => {
    rt.db.revisions.nextWarnings = []
    rt.db.revisions.list.push({ ...revision, error: null })
    rt.db.revisions.files[String(revision.number)] = apps
    return revision
  }

  const readFailure = (read: 'preview' | 'list') => {
    const message = rt.db.revisions.readFailures[read]
    if (message === null) return
    rt.db.revisions.readFailures[read] = null
    throw new ApiError(message, 500)
  }

  return {
    live: () =>
      rt.call('signed-in', (): LiveRevision => {
        const readFailure = rt.db.revisions.nextReadFailure
        if (readFailure !== null) {
          rt.db.revisions.nextReadFailure = null
          throw new ApiError(readFailure, 500)
        }
        const live = liveOf(rt.db)
        return { live: live ? toRevision(live) : null, running: rt.db.revisions.running }
      }),
    publish: () =>
      rt.call('editor', (): Revision => {
        refuseWhileRunning()
        const number = nextNumber(rt)
        const startedAt = rt.nowIso()
        failIfSet(number, startedAt, null)
        const { apps, itemIds } = nextPublish(rt.db, rt.nowIso())
        if (apps.length === 0) {
          recordFailed(number, startedAt, { code: 'NOTHING_TO_PUBLISH', message: NOTHING_TO_PUBLISH }, null)
          fail(422, 'NOTHING_TO_PUBLISH', NOTHING_TO_PUBLISH, { revision: number })
        }
        const startedBy = rt.actor() ?? ''
        const warnings = rt.db.revisions.nextWarnings
        const published = record({ number, state: 'published', startedBy, startedAt, finishedAt: rt.nowIso(), summary: summaryOf(apps), warnings, rollbackOf: null }, apps)
        rt.db.revisions.liveItemIds = itemIds
        rt.db.revisions.provenance[String(number)] = languagesOf(apps).map((code) => provenanceOf(rt, code))
        rt.db.revisions.itemIds[String(number)] = rt.db.revisions.liveItemIds
        // Git Issue 122: each language manifest this publish shipped from QA is Production now.
        const shipped = new Set(languagesOf(apps))
        for (const m of rt.db.gameManifests) if (m.purpose === 'language' && m.state === 'qa' && shipped.has(m.langCode)) m.state = 'production'
        // A language manifest the manifest routes have not made yet takes the state it would have had.
        const changeOver = rt.db.manifestChangeOver
        if (changeOver !== null) {
          rt.db.manifestChangeOver = Object.fromEntries(Object.entries(changeOver).map(([code, state]) => [code, state === 'qa' && shipped.has(code) ? 'production' : state]))
        }
        return published
      }),
    preview: () =>
      rt.call('signed-in', (): RevisionPreview => {
        readFailure('preview')
        return previewOf(rt.db, rt.nowIso())
      }),
    list: ({ limit, offset }) =>
      rt.call('signed-in', () => {
        readFailure('list')
        const newestFirst = [...runningRow(rt.db), ...rt.db.revisions.list].sort((a, b) => b.number - a.number)
        return { items: newestFirst.slice(offset, offset + limit), total: newestFirst.length, limit, offset }
      }),
    get: (number, options) =>
      rt.call('signed-in', (): RevisionDetail => {
        const json = options?.json === true
        if (json && rt.db.session.user?.role !== 'admin') fail(403, 'FORBIDDEN', "Only an admin can read a revision's stored JSON", {})
        const found = rt.db.revisions.list.find((r) => r.number === number)
        if (!found) return fail(404, 'NOT_FOUND', `Revision ${String(number)} not found`, {})
        const files = filesOf(number, rt.db.revisions.files[String(number)] ?? [])
        return { ...found, files: found.state === 'published' ? files.map((f) => (json ? f : { path: f.path })) : [] }
      }),
    rollback: (target) =>
      rt.call('editor', (): Revision => {
        const db = rt.db
        const found = db.revisions.list.find((r) => r.number === target)
        if (!found) return fail(404, 'NOT_FOUND', `Revision ${String(target)} not found`, {})
        // As the API: a published revision without stored files can't be put back either (T017).
        if (found.state !== 'published' || db.revisions.files[String(target)] === undefined) {
          fail(409, 'ROLLBACK_TARGET_NOT_PUBLISHED', `Revision ${String(target)} was not published`, { number: target, state: found.state })
        }
        // Git Issue 182, as the API: live with nothing attempted after it. A running publish is a later attempt too.
        const newest = Math.max(db.revisions.running?.number ?? 0, ...db.revisions.list.map((r) => r.number))
        if (newest === target) fail(409, 'ROLLBACK_TARGET_LIVE', `Revision ${String(target)} is already live`, { number: target })
        refuseWhileRunning()
        const number = nextNumber(rt)
        const startedAt = rt.nowIso()
        failIfSet(number, startedAt, target)
        const apps = db.revisions.files[String(target)] ?? []
        const restored: RevisionWarning[] = languagesOf(apps)
          .filter((code) => db.languages.find((l) => l.code === code)?.status !== 'active')
          .map((langCode) => ({
            code: 'RESTORED_INACTIVE_LANGUAGE',
            langCode,
            message: `The language "${langCode}" is not active in the CMS, but the rollback put it back for app users.`,
          }))
        const startedBy = rt.actor() ?? ''
        const warnings = [...restored, ...db.revisions.nextWarnings]
        const rolledBack = record({ number, state: 'published', startedBy, startedAt, finishedAt: rt.nowIso(), summary: found.summary, warnings, rollbackOf: target }, apps)
        // T021: the target's versions are live again; a version deleted since is gone from the live set.
        const existing = new Set(db.items.map((i) => i.id))
        db.revisions.liveItemIds = (db.revisions.itemIds[String(target)] ?? []).filter((id) => existing.has(id))
        db.revisions.itemIds[String(number)] = db.revisions.liveItemIds
        // Git Issue 58: a rollback keeps the record of the revision it puts back.
        const recorded = db.revisions.provenance[String(target)]
        if (recorded) db.revisions.provenance[String(number)] = recorded
        return rolledBack
      }),
  }
}

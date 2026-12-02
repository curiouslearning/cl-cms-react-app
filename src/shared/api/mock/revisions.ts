import type { RevisionsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { LiveRevision, Revision } from '../types'
import type { ItemRecord, MockRevisionFailure } from './db'
import type { MockRuntime } from './runtime'

const NOTHING_TO_PUBLISH = 'Nothing to publish: make at least one language Active and give it an app whose packs are ready.'

/**
 * Whether a refusal records a failed revision and sends its number (the contract): `PUBLISH_TAKEN_OVER`, every 422 and
 * every 503 do; 400, 401, 403, 415 and `PUBLISH_RUNNING` create none.
 */
const takesRevision = (failure: MockRevisionFailure) =>
  failure.code === 'PUBLISH_TAKEN_OVER' || failure.status === 422 || failure.status === 503

/** The v2 Publish's choice (API spec 029, `pickLiveVersion`): per slot, the highest version; ties to the greater id. */
function newestOfEachSlot(items: readonly ItemRecord[]): string[] {
  const newest = new Map<string, ItemRecord>()
  for (const item of items) {
    const slot = [item.kind, item.engineSlug, item.bookSlug ?? '', item.langCode ?? ''].join('|')
    const best = newest.get(slot)
    if (!best || item.version > best.version || (item.version === best.version && item.id > best.id)) newest.set(slot, item)
  }
  return [...newest.values()].map((item) => item.id)
}

/** The next revision number: every attempt takes one, failed ones too (the API's spec 032). */
const nextNumber = (rt: MockRuntime) => Math.max(0, ...rt.db.revisions.list.map((r) => r.number)) + 1

/**
 * The v2 Publish, in memory (spec 021). An "app" is a language's game in production; a language counts when it is
 * Active and has one. Publishing is instant; a test sets `running` or `nextFailure` to see the refusals.
 */
export function mockRevisions(rt: MockRuntime): RevisionsApi {
  const fail = (status: number, code: string, message: string, details: Readonly<Record<string, unknown>>): never => {
    throw new ApiError(message, status, { code, details })
  }

  const recordFailed = (number: number, startedAt: string) => {
    const startedBy = rt.actor() ?? ''
    rt.db.revisions.list.push({ number, state: 'failed', startedBy, startedAt, finishedAt: rt.nowIso(), summary: null, warnings: [] })
  }

  return {
    live: () =>
      rt.call('signed-in', (): LiveRevision => {
        const readFailure = rt.db.revisions.nextReadFailure
        if (readFailure !== null) {
          rt.db.revisions.nextReadFailure = null
          throw new ApiError(readFailure, 500)
        }
        const published = rt.db.revisions.list.filter((r) => r.state === 'published')
        const live = published.reduce<Revision | null>((best, r) => (best === null || r.number > best.number ? r : best), null)
        return { live, running: rt.db.revisions.running }
      }),
    publish: () =>
      rt.call('editor', (): Revision => {
        const db = rt.db
        const running = db.revisions.running
        if (running) fail(409, 'PUBLISH_RUNNING', `A publish by ${running.startedBy} is already running.`, { ...running })
        const number = nextNumber(rt)
        const startedAt = rt.nowIso()
        const failure = db.revisions.nextFailure
        if (failure) {
          db.revisions.nextFailure = null
          if (!takesRevision(failure)) fail(failure.status, failure.code, failure.message, { ...failure.details })
          recordFailed(number, startedAt)
          fail(failure.status, failure.code, failure.message, { revision: number, ...failure.details })
        }
        const active = new Set(db.languages.filter((l) => l.status === 'active').map((l) => l.code))
        const apps = new Set(
          db.items
            .filter((i) => i.kind === 'lang' && i.status === 'production' && i.langCode !== null && active.has(i.langCode))
            .map((i) => `${i.engineSlug}::${i.langCode ?? ''}`),
        )
        const languages = new Set([...apps].map((app) => app.split('::')[1]))
        if (apps.size === 0) {
          recordFailed(number, startedAt)
          fail(422, 'NOTHING_TO_PUBLISH', NOTHING_TO_PUBLISH, { revision: number })
        }
        const revision: Revision = {
          number,
          state: 'published',
          startedBy: rt.actor() ?? '',
          startedAt,
          finishedAt: rt.nowIso(),
          summary: { languageCount: languages.size, appCount: apps.size },
          warnings: db.revisions.nextWarnings,
        }
        db.revisions.nextWarnings = []
        db.revisions.list.push(revision)
        db.revisions.liveItemIds = newestOfEachSlot(db.items)
        return revision
      }),
  }
}

import { ApiError } from '../errors'
import type { ReferenceKind, Usage } from '../types'
import type { MockDb } from './db'
import { liveVersions, schemaVersionOf } from './contentVersions'
import { collectReferences } from './schema/references'

/**
 * Where graphemes, sounds and words are used (spec 013, contract v5 §8.5): one usage per **live** content version that
 * references a target, active or not (re-activating its schema version would serve it). Superseded versions don't
 * count.
 */

export interface Target {
  readonly type: ReferenceKind
  readonly id: string
}

export function usagesOf(db: MockDb, targets: readonly Target[]): Usage[] {
  const wanted = (type: ReferenceKind, id: string) => targets.some((t) => t.type === type && t.id === id)
  const usages: Usage[] = []
  for (const content of db.appContents) {
    const app = db.apps.find((a) => a.id === content.appId)
    if (!app) continue
    for (const version of liveVersions(db, content.id).values()) {
      const schema = schemaVersionOf(db, app.id, version.schemaRevision)
      if (!schema) continue
      const references = collectReferences(schema.definition, version.data)
        .filter((r) => wanted(r.type, r.id))
        .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
      if (!references.length) continue
      usages.push({
        appId: app.id,
        appName: app.name,
        contentId: content.id,
        contentName: content.name,
        langCode: content.langCode,
        contentVersionId: version.id,
        schemaRevision: version.schemaRevision,
        schemaVersion: schema.schemaVersion,
        active: version.schemaRevision === app.activeRevision,
        references,
      })
    }
  }
  return usages.sort(
    (a, b) =>
      a.appName.localeCompare(b.appName) || a.contentName.localeCompare(b.contentName) || a.langCode.localeCompare(b.langCode) || a.schemaRevision - b.schemaRevision,
  )
}

/**
 * 409 `REFERENCED` (contract §7.2) when live content versions use any of `targets`: `what` names the item ("This
 * word"), worded as the API's `ReferencedError`.
 */
export function refuseIfReferenced(db: MockDb, targets: readonly Target[], what: string): void {
  const contentCount = new Set(usagesOf(db, targets).map((u) => u.contentId)).size
  if (contentCount) {
    throw new ApiError(`${what} is used by ${String(contentCount)} content${contentCount === 1 ? '' : 's'}; see its usages`, 409, {
      code: 'REFERENCED',
      details: { contentCount },
    })
  }
}

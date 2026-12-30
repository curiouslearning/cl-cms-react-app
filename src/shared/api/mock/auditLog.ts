import type { AuditLogApi } from '../CmsApi'
import { AUDIT_RECORD_TYPES } from '../types'
import { badRequest, type MockRuntime } from './runtime'

/** Git Issue 171: the sample entries, filtered and paged as the API does. Of the mock's own writes only changes of people add one (Git Issue 178). */
export function mockAuditLog(rt: MockRuntime): AuditLogApi {
  return {
    list: ({ limit, offset, actor, recordType, from, to }) =>
      rt.call('admin', () => {
        if (recordType !== undefined && !AUDIT_RECORD_TYPES.some((known) => known === recordType)) throw badRequest('Unknown kind of record')
        const matches = rt.db.auditEntries
          .filter(
            (e) =>
              (actor === undefined || e.actor.userId === actor) &&
              (recordType === undefined || e.recordType === recordType) &&
              (from === undefined || Date.parse(e.at) >= Date.parse(from)) &&
              (to === undefined || Date.parse(e.at) < Date.parse(to)),
          )
          .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        // Git Issue 200: the people among an entry's records are named as they are read, those removed included.
        const users = [...rt.db.users, ...rt.db.removedUsers]
        const items = matches.slice(offset, offset + limit).map((e) => ({
          ...e,
          people: (e.change?.records ?? []).flatMap((id) => {
            const user = users.find((u) => u.id === id)
            return user ? [{ userId: id, email: user.email }] : []
          }),
        }))
        return { items, total: matches.length, limit, offset }
      }),
  }
}

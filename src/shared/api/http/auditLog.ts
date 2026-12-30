import type { AuditLogApi } from '../CmsApi'
import type { AccessChange, AuditChange, AuditEntry, AuditLogQuery, Page, UserAccess } from '../types'
import { array, DecodeError, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import type { Transport } from './transport'

/** `role` is read as text, as an entry's `kind` is: a fallback would name a role the person never had. */
const userAccess: Decoder<UserAccess> = object({ role: string, reviewLanguages: array(string) })

const accessChange: Decoder<AccessChange> = object({ before: nullable(userAccess), after: nullable(userAccess) })

/** Null when it is missing (an API from before Git Issue 178) or its shape is wrong: the rest of the log still shows. */
const access: Decoder<AccessChange | null> = (value, path) => {
  try {
    return accessChange(value, path)
  } catch (error) {
    if (error instanceof DecodeError) return null
    throw error
  }
}

const change: Decoder<AuditChange> = object({
  via: oneOf(['session', 'bearer', 'mcp']),
  operation: string,
  path: nullable(string),
  records: array(string),
  status: nullable(number),
  tokenId: nullable(string),
  access,
})

/** `kind` and `recordType` are read as text: a newer API's value shows by its own name instead of failing the page. */
const entry: Decoder<AuditEntry> = object({
  id: string,
  kind: string,
  outcome: oneOf(['succeeded', 'failed', 'refused']),
  at: string,
  actor: object({ userId: string, email: string }),
  revision: nullable(number),
  rollbackOf: nullable(number),
  languages: array(string),
  manifests: array(object({ langCode: string, manifestId: string, version: number })),
  reason: nullable(object({ code: string, message: string })),
  change: nullable(change),
  recordType: nullable(string),
  // Git Issue 200: an API from before it sends none.
  people: withDefault(array(object({ userId: string, email: string })), []),
})

const entryPage: Decoder<Page<AuditEntry>> = object({ items: array(entry), total: number, limit: number, offset: number })

/** The query string of a page: unset filters are left out. */
function toQuery({ limit, offset, actor, recordType, from, to }: AuditLogQuery): Record<string, string> {
  return {
    limit: String(limit),
    offset: String(offset),
    ...(actor === undefined ? {} : { actor }),
    ...(recordType === undefined ? {} : { recordType }),
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
  }
}

/** The audit log (the API's Git Issues 63, 118 and 171): one read, admins only. */
export function httpAuditLog(transport: Transport): AuditLogApi {
  return { list: (query) => transport.request('GET', '/api/audit-log', entryPage, { query: toQuery(query) }) }
}

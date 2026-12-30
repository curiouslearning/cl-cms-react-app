import type { GroupsApi } from '../CmsApi'
import { GAME_MANIFEST_PURPOSES, GAME_MANIFEST_STATES, GROUP_STATUSES, type Group, type GroupManifest } from '../types'
import { array, number, object, oneOf, string, type Decoder } from './decode'
import type { Transport } from './transport'

const groupManifest: Decoder<GroupManifest> = object({
  langCode: string,
  manifestId: string,
  name: string,
  purpose: oneOf(GAME_MANIFEST_PURPOSES),
  state: oneOf(GAME_MANIFEST_STATES),
  version: number,
  givenAt: string,
  givenBy: string,
})

const group: Decoder<Group> = object({
  id: string,
  code: string,
  name: string,
  description: string,
  status: oneOf(GROUP_STATUSES),
  version: number,
  manifests: array(groupManifest),
  createdAt: string,
  createdBy: string,
  updatedAt: string,
  updatedBy: string,
})

const list = object({ items: array(group) })

/** Git Issue 65: groups (cl-cms-express-api `/api/groups`). */
export function httpGroups(transport: Transport): GroupsApi {
  const one = (id: string) => `/api/groups/${encodeURIComponent(id)}`
  const manifestPath = (id: string, manifestId: string) => `${one(id)}/manifests/${encodeURIComponent(manifestId)}`
  return {
    list: async () => (await transport.request('GET', '/api/groups', list)).items,
    get: (id) => transport.request('GET', one(id), group),
    create: (input) => transport.request('POST', '/api/groups', group, { body: input }),
    update: (id, change, expectedVersion) => transport.request('PATCH', one(id), group, { body: { ...change, expectedVersion } }),
    give: (id, manifestId, expectedVersion) => transport.request('PUT', manifestPath(id, manifestId), group, { body: { expectedVersion } }),
    take: (id, manifestId, expectedVersion) => transport.request('DELETE', manifestPath(id, manifestId), group, { query: { expectedVersion: String(expectedVersion) } }),
  }
}

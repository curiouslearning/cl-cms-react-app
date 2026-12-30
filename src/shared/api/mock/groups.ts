import type { GroupsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { Group } from '../types'
import { groupsListing, newUuid, type GroupRecord, type MockDb } from './db'
import { badRequest, notFound, type MockRuntime } from './runtime'

const CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

const refused = (status: number, code: string, message: string, details?: unknown) => new ApiError(message, status, { code, details })

/** The group as the API answers it: each manifest with its present name, purpose, state and version, by language. */
function view(db: MockDb, { manifests, ...record }: GroupRecord): Group {
  return {
    ...record,
    manifests: manifests
      .flatMap(({ manifestId, givenAt, givenBy }) => {
        const manifest = db.gameManifests.find((m) => m.id === manifestId)
        if (!manifest) return []
        const { langCode, name, purpose, state, version } = manifest
        return [{ langCode, manifestId, name, purpose, state, version, givenAt, givenBy }]
      })
      .sort((a, b) => (a.langCode < b.langCode ? -1 : 1)),
  }
}

/** Git Issue 65: the API's group routes (its DEVSPEC 43) in memory. */
export function mockGroups(rt: MockRuntime): GroupsApi {
  /** Refuses an id in the address that is not a UUID, as the API does before it looks anything up. */
  const checkIds = (...ids: string[]) => {
    if (!ids.every((id) => UUID.test(id))) throw badRequest('id: Invalid UUID')
  }
  const find = (id: string): GroupRecord => {
    checkIds(id)
    const record = rt.db.groups.find((g) => g.id === id)
    if (!record) throw notFound(`Group "${id}" not found`)
    return record
  }
  /** The version comes first, as in the API; whether the group is closed is checked only when something would change. */
  const forWrite = (id: string, expectedVersion: number): GroupRecord => {
    const record = find(id)
    if (record.version !== expectedVersion) {
      throw refused(409, 'GROUP_CHANGED', `The group is at version ${String(record.version)}; reload it and try again`, { version: record.version })
    }
    return record
  }
  const assertOpen = (record: GroupRecord) => {
    if (record.status === 'closed') throw refused(409, 'GROUP_CLOSED', 'The group is closed. Reopen it to change it')
  }
  const changed = (record: GroupRecord) => {
    record.version += 1
    record.updatedAt = rt.nowIso()
    record.updatedBy = rt.actor() ?? ''
  }
  const manifestOf = (id: string) => {
    const manifest = rt.db.gameManifests.find((m) => m.id === id)
    if (!manifest) throw notFound(`Manifest "${id}" not found`)
    return manifest
  }

  return {
    list: () =>
      rt.call('signed-in', () =>
        [...rt.db.groups]
          .sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name, 'en') : a.status === 'open' ? -1 : 1))
          .map((g) => view(rt.db, g)),
      ),
    get: (id) => rt.call('signed-in', () => view(rt.db, find(id))),
    create: (input) =>
      rt.call('editor', () => {
        const name = input.name.trim()
        if (name === '') throw badRequest('name: required')
        if (input.code.length < 3 || input.code.length > 32 || !CODE.test(input.code)) {
          throw badRequest('code: a group code is lower-case letters, digits and single hyphens between them')
        }
        if (rt.db.groups.some((g) => g.code === input.code)) {
          throw refused(409, 'GROUP_CODE_TAKEN', `The code "${input.code}" belongs to another group, open or closed. A code is never used twice`)
        }
        const now = rt.nowIso()
        const who = rt.actor() ?? ''
        const record: GroupRecord = {
          id: newUuid(rt.db),
          code: input.code,
          name,
          description: input.description ?? '',
          status: 'open',
          version: 1,
          manifests: [],
          createdAt: now,
          createdBy: who,
          updatedAt: now,
          updatedBy: who,
        }
        rt.db.groups.push(record)
        return view(rt.db, record)
      }),
    update: (id, change, expectedVersion) =>
      rt.call('editor', () => {
        const record = forWrite(id, expectedVersion)
        const next = { name: change.name?.trim() ?? record.name, description: change.description ?? record.description, status: change.status ?? record.status }
        if (next.name === '') throw badRequest('name: required')
        if (next.name !== record.name || next.description !== record.description || next.status !== record.status) {
          if (next.status === 'closed') assertOpen(record)
          Object.assign(record, next)
          changed(record)
        }
        return view(rt.db, record)
      }),
    give: (id, manifestId, expectedVersion) =>
      rt.call('editor', () => {
        checkIds(id, manifestId)
        const manifest = manifestOf(manifestId)
        if (manifest.purpose === 'language') {
          throw refused(422, 'LANGUAGE_PURPOSE', 'A group gets normal content by listing nothing for the language. Give it a study, pilot or other manifest')
        }
        const record = forWrite(id, expectedVersion)
        if (!record.manifests.some((m) => m.manifestId === manifestId)) {
          assertOpen(record)
          record.manifests = [
            ...record.manifests.filter((m) => manifestOf(m.manifestId).langCode !== manifest.langCode),
            { manifestId, givenAt: rt.nowIso(), givenBy: rt.actor() ?? '' },
          ]
          changed(record)
        }
        return view(rt.db, record)
      }),
    take: (id, manifestId, expectedVersion) =>
      rt.call('editor', () => {
        checkIds(id, manifestId)
        const record = forWrite(id, expectedVersion)
        if (!record.manifests.some((m) => m.manifestId === manifestId)) throw notFound(`The group does not list the manifest "${manifestId}"`)
        assertOpen(record)
        record.manifests = record.manifests.filter((m) => m.manifestId !== manifestId)
        changed(record)
        return view(rt.db, record)
      }),
  }
}

/** Refuses deleting a manifest a group lists, open or closed (the API's 409 `MANIFEST_IN_GROUPS`). */
export function assertInNoGroup(db: MockDb, manifestId: string): void {
  const groups = groupsListing(db, manifestId)
  if (groups.length > 0) {
    throw refused(409, 'MANIFEST_IN_GROUPS', `The manifest is given to ${groups.map((g) => `"${g.code}"`).join(', ')}. Take it away there first; if a group is closed, reopen it, take the manifest away and close it again`, { groups })
  }
}

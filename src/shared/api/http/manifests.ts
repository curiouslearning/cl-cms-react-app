import type { ManifestsApi } from '../CmsApi'
import type { ManifestDetail, ManifestDraft, ManifestEntry } from '../types'
import { array } from './decode'
import { manifestDetail, manifestSummary, validation, type WithPublicUrl } from './dto'
import type { ClientMemory } from './memory'
import type { Transport } from './transport'

const path = (id: string) => `/api/manifests/${encodeURIComponent(id)}`

const entryBody = (e: ManifestEntry) => ({
  engineSlug: e.engineSlug,
  bookSlug: e.bookSlug,
  langCode: e.langCode,
  channel: e.channel,
  pinnedVersion: e.pinnedVersion,
  title: e.title,
  userType: e.userType,
  cacheable: e.cacheable,
})

/** The whole draft, also on PATCH (http-mapping.md, mismatch 9). */
const draftBody = (d: ManifestDraft) => ({
  type: d.type,
  name: d.name,
  langCode: d.langCode,
  displayName: d.displayName,
  displayNameNative: d.displayNameNative,
  description: d.description,
  enabled: d.enabled,
  entries: d.entries.map(entryBody),
})

/** Manifests (contract: `/api/manifests`); remembers each `publicUrl` for the synchronous `publicUrl()`. */
export function httpManifests(transport: Transport, memory: ClientMemory): ManifestsApi {
  const remember = (detail: WithPublicUrl<ManifestDetail>): ManifestDetail => {
    memory.manifestUrls.set(detail.value.manifest.id, detail.publicUrl)
    return detail.value
  }
  return {
    list: async () =>
      (await transport.request('GET', '/api/manifests', array(manifestSummary))).map(({ value, publicUrl }) => {
        memory.manifestUrls.set(value.id, publicUrl)
        return value
      }),
    get: async (id) => remember(await transport.request('GET', path(id), manifestDetail)),
    create: async (draft) =>
      remember(await transport.request('POST', '/api/manifests', manifestDetail, { body: draftBody(draft) })),
    update: async (id, draft) =>
      remember(await transport.request('PATCH', path(id), manifestDetail, { body: draftBody(draft) })),
    remove: async (id) => {
      await transport.send('DELETE', path(id))
      memory.manifestUrls.delete(id)
    },
    validate: (entries) =>
      transport.request('POST', '/api/manifests/validation', validation, { body: { entries: entries.map(entryBody) } }),
    publicUrl: (id) => {
      const known = memory.manifestUrls.get(id)
      if (known !== undefined) return known
      // The contract's formula, once the delivery status has named the PUBLIC bucket.
      return memory.publicBaseUrl === null
        ? ''
        : `${memory.publicBaseUrl}/static/manifests/${encodeURIComponent(id)}.json`
    },
  }
}

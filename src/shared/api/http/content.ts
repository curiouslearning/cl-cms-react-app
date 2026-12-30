import type { ContentApi } from '../CmsApi'
import { ApiError, NetworkError } from '../errors'
import type { DeleteVersionResult, PreviewInfo } from '../types'
import { array, isRecord, object, string } from './decode'
import { draftPreview, engine, inventoryItem, preview, versionProvenance } from './dto'
import type { FetchLike, Transport } from './transport'

const item = (id: string) => `/api/content-items/${encodeURIComponent(id)}`

/** What a failed preview entry said: the contract's error message, else the start of its body. */
async function entryFailure(response: Response): Promise<string> {
  const text = await response.text().catch(() => '')
  try {
    const body: unknown = JSON.parse(text)
    if (isRecord(body) && isRecord(body['error']) && typeof body['error']['message'] === 'string') {
      return body['error']['message']
    }
  } catch {
    // Not JSON: use the text.
  }
  return text.trim().slice(0, 200) || response.statusText
}

/**
 * Takes a new 30-minute preview and checks its entry before the dialog loads it (research §R11). The entry is a public
 * capability URL served in a CSP sandbox, so the check sends no cookie. Each call makes a new preview, so reopening
 * the dialog after expiry just works.
 */
async function checked<T extends PreviewInfo>(baseUrl: string, fetch: FetchLike, created: Promise<T>): Promise<T> {
  const answer = await created
  const entryUrl = `${baseUrl}${answer.entryUrl}`
  let response: Response
  try {
    response = await fetch(entryUrl, { method: 'GET', credentials: 'omit' })
  } catch (cause) {
    throw new NetworkError(undefined, { cause })
  }
  if (!response.ok) {
    throw new ApiError(`Preview entry failed (HTTP ${String(response.status)}): ${await entryFailure(response)}`, response.status, {
      requestId: response.headers.get('X-Request-Id'),
    })
  }
  return { ...answer, entryUrl }
}

/** Inventory and lifecycle (contract: `/api/content-items`, `/api/engines`). */
export function httpContent(transport: Transport, baseUrl: string, fetch: FetchLike): ContentApi {
  return {
    previewInfo: (itemId) => checked(baseUrl, fetch, transport.request('POST', `${item(itemId)}/previews`, preview)),
    draftPreviewInfo: (langCode, appKey, contentId) =>
      checked(
        baseUrl,
        fetch,
        transport.request('POST', `/api/languages/${encodeURIComponent(langCode)}/apps/${encodeURIComponent(appKey)}/previews`, draftPreview, {
          body: contentId === undefined ? {} : { contentId },
        }),
      ),
    // Cookie-authenticated, so it loads as a same-origin <img> (http-mapping.md, mismatch 4).
    iconUrl: (itemId) => `${baseUrl}${item(itemId)}/icon`,
    inventory: () => transport.request('GET', '/api/content-items', array(inventoryItem)),
    item: (itemId) => transport.request('GET', item(itemId), inventoryItem),
    provenance: (itemId, { revision, langCode } = {}) =>
      transport.request('GET', `${item(itemId)}/provenance`, versionProvenance, {
        query: { ...(revision === undefined ? {} : { revision: String(revision) }), ...(langCode === undefined ? {} : { langCode }) },
      }),
    engines: () => transport.request('GET', '/api/engines', array(engine)),
    setOrientation: async (engineSlug, orientation) =>
      (
        await transport.request('PATCH', `/api/engines/${encodeURIComponent(engineSlug)}`, engine, {
          body: { orientation },
        })
      ).orientation,
    setCacheable: async (engineSlug, cacheable) =>
      (
        await transport.request('PATCH', `/api/engines/${encodeURIComponent(engineSlug)}`, engine, {
          body: { cacheable },
        })
      ).cacheable,
    deleteVersion: async (itemId, options = {}): Promise<DeleteVersionResult> => {
      if (!options.force) {
        await transport.send('DELETE', item(itemId))
        return { kind: 'deleted' }
      }
      const answer = await transport.requestOrEmpty('DELETE', item(itemId), object({ message: string }), {
        query: { force: 'true' },
      })
      return answer === null ? { kind: 'deleted' } : { kind: 'deleted-live', message: answer.message }
    },
    updateNotes: async (itemId, versionNotes) =>
      (await transport.request('PATCH', item(itemId), object({ versionNotes: string }), { body: { versionNotes } }))
        .versionNotes,
  }
}

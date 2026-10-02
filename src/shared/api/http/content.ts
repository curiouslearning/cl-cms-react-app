import type { ContentApi } from '../CmsApi'
import { array, object, string } from './decode'
import { demotionCascade, engine, inventoryItem } from './dto'
import type { Transport } from './transport'

/** The content operations implemented so far; `previewInfo` follows in T018. */
export type SupportedContentApi = Omit<ContentApi, 'previewInfo'>

const item = (id: string) => `/api/content-items/${encodeURIComponent(id)}`

/** Inventory and lifecycle (contract: `/api/content-items`, `/api/engines`). */
export function httpContent(transport: Transport, baseUrl: string): SupportedContentApi {
  return {
    // Cookie-authenticated, so it loads as a same-origin <img> (http-mapping.md, mismatch 4).
    iconUrl: (itemId) => `${baseUrl}${item(itemId)}/icon`,
    inventory: () => transport.request('GET', '/api/content-items', array(inventoryItem)),
    engines: () => transport.request('GET', '/api/engines', array(engine)),
    setOrientation: async (engineSlug, orientation) =>
      (
        await transport.request('PATCH', `/api/engines/${encodeURIComponent(engineSlug)}`, engine, {
          body: { orientation },
        })
      ).orientation,
    updateNotes: async (itemId, versionNotes) =>
      (await transport.request('PATCH', item(itemId), object({ versionNotes: string }), { body: { versionNotes } }))
        .versionNotes,
    promote: (itemId) => transport.send('POST', `${item(itemId)}/promotion`),
    previewDemote: (itemId) =>
      transport.request('POST', `${item(itemId)}/demotion`, demotionCascade, { query: { dryRun: 'true' } }),
    demote: (itemId) => transport.request('POST', `${item(itemId)}/demotion`, demotionCascade),
  }
}

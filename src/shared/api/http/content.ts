import type { ContentApi } from '../CmsApi'
import { array, object, string } from './decode'
import { demotionCascade, engine, inventoryItem } from './dto'
import type { Transport } from './transport'

/** The content operations the contract supports; `iconUrl` and `previewInfo` wait for the API's spec 003. */
export type SupportedContentApi = Omit<ContentApi, 'iconUrl' | 'previewInfo'>

const item = (id: string) => `/api/content-items/${encodeURIComponent(id)}`

/** Inventory and lifecycle (contract: `/api/content-items`, `/api/engines`). */
export function httpContent(transport: Transport): SupportedContentApi {
  return {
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

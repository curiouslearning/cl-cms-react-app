import type { PublishApi } from '../CmsApi'
import { deliveryStatus, staticChanges } from './dto'
import type { ClientMemory } from './memory'
import type { Transport } from './transport'

/**
 * Delivery status and publishing (contract: `/api/publishing`). Rebuild and publish requests answer 202 and are
 * merged by the server while one is running, so they never fail for being repeated.
 */
export function httpPublish(transport: Transport, memory: ClientMemory): PublishApi {
  return {
    status: async () => {
      const status = await transport.request('GET', '/api/publishing', deliveryStatus)
      memory.publicBaseUrl = status.publicBaseUrl
      return status
    },
    changes: () => transport.request('GET', '/api/publishing/changes', staticChanges),
    rebuild: () => transport.send('POST', '/api/publishing/rebuild-requests', { body: { mode: 'full', fresh: true } }),
    publish: () => transport.send('POST', '/api/publishing/publish-requests'),
  }
}

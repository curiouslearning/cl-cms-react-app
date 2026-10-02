import type { SlugsApi } from '../CmsApi'
import { array } from './decode'
import { reservedCore, reservedEngine } from './dto'
import type { Transport } from './transport'

/** Permanent slug reservations (contract: `/api/engine-slugs`, the flat `/api/core-slugs`). The UI has confirmed. */
export function httpSlugs(transport: Transport): SlugsApi {
  return {
    engines: () => transport.request('GET', '/api/engine-slugs', array(reservedEngine)),
    cores: () => transport.request('GET', '/api/core-slugs', array(reservedCore)),
    reserveEngine: (slug) => transport.send('POST', '/api/engine-slugs', { body: { slug, confirmed: true } }),
    reserveCore: (engineSlug, slug) =>
      transport.send('POST', '/api/core-slugs', { body: { engineSlug, slug, confirmed: true } }),
  }
}

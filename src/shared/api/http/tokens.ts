import type { TokensApi } from '../CmsApi'
import { array } from './decode'
import { createdToken, mcpToken } from './dto'
import type { Transport } from './transport'

const path = (id: string) => `/api/mcp-tokens/${encodeURIComponent(id)}`

/**
 * Personal MCP tokens (contract: `/api/mcp-tokens`, session only). Removing one's own token and an admin removing any
 * token are the same endpoint; the role decides (http-mapping.md, mismatch 8).
 */
export function httpTokens(transport: Transport): TokensApi {
  return {
    listOwn: () => transport.request('GET', '/api/mcp-tokens', array(mcpToken)),
    listAll: () => transport.request('GET', '/api/mcp-tokens', array(mcpToken), { query: { scope: 'all' } }),
    create: (input) =>
      transport.request('POST', '/api/mcp-tokens', createdToken, {
        body: { name: input.name, permission: input.permission },
      }),
    removeOwn: (id) => transport.send('DELETE', path(id)),
    removeAny: (id) => transport.send('DELETE', path(id)),
  }
}

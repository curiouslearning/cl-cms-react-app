import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpTokens } from './tokens'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, tokens: httpTokens(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('HTTP MCP tokens (US2)', () => {
  it('lists own tokens from GET /api/mcp-tokens and all tokens with ?scope=all', async () => {
    const { fake, tokens } = setup({ 'GET /api/mcp-tokens': { json: [fx.tokenJson] } })
    await expect(tokens.listOwn()).resolves.toEqual([fx.tokenJson])
    await expect(tokens.listAll()).resolves.toEqual([fx.tokenJson])
    expect(fake.calls.map((c) => c.query)).toEqual([{}, { scope: 'all' }])
  })

  it('creates a token with POST /api/mcp-tokens and splits the flat answer into value and record', async () => {
    const { fake, tokens } = setup({ 'POST /api/mcp-tokens': { status: 201, json: fx.createdTokenJson } })
    await expect(tokens.create({ name: 'ci bot', permission: 'upload' })).resolves.toEqual({
      token: fx.createdTokenJson.token,
      record: fx.tokenJson,
    })
    expect(fake.only().body).toEqual({ name: 'ci bot', permission: 'upload' })
  })

  it('passes a refused permission on (a contributor asking for edit)', async () => {
    const { tokens } = setup({
      'POST /api/mcp-tokens': { status: 403, json: fx.errorJson('FORBIDDEN', 'Contributors may only create upload tokens') },
    })
    await expect(tokens.create({ name: 'x', permission: 'edit' })).rejects.toEqual(
      new ApiError('Contributors may only create upload tokens', 403),
    )
  })

  it('removes own and any token with DELETE /api/mcp-tokens/{id}', async () => {
    const { fake, tokens } = setup({ [`DELETE /api/mcp-tokens/${fx.tokenJson.id}`]: { status: 204 } })
    await tokens.removeOwn(fx.tokenJson.id)
    await tokens.removeAny(fx.tokenJson.id)
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      `DELETE /api/mcp-tokens/${fx.tokenJson.id}`,
      `DELETE /api/mcp-tokens/${fx.tokenJson.id}`,
    ])
  })
})

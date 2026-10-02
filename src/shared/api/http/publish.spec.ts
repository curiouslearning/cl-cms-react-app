import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { createClientMemory } from './memory'
import { httpPublish } from './publish'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  const memory = createClientMemory()
  return { fake, memory, publish: httpPublish(createTransport({ baseUrl: '', fetch: fake.fetch }), memory) }
}

describe('HTTP publishing (US2)', () => {
  it('reads the delivery status from GET /api/publishing, field for field, and remembers the PUBLIC base URL', async () => {
    const { memory, publish } = setup({ 'GET /api/publishing': { json: fx.deliveryStatusJson } })
    await expect(publish.status()).resolves.toEqual(fx.deliveryStatusJson)
    expect(memory.publicBaseUrl).toBe('https://public.example.org')
  })

  it('reads the changes since the last publish from GET /api/publishing/changes', async () => {
    const { publish } = setup({ 'GET /api/publishing/changes': { json: fx.changesJson } })
    await expect(publish.changes()).resolves.toMatchObject({ since: fx.T, changes: { uploaded: [expect.anything()] } })
  })

  it('requests a fresh full rebuild with POST /api/publishing/rebuild-requests (202)', async () => {
    const { fake, publish } = setup({ 'POST /api/publishing/rebuild-requests': { status: 202, json: fx.rebuildAcceptedJson } })
    await expect(publish.rebuild()).resolves.toBeUndefined()
    expect(fake.only()).toMatchObject({ method: 'POST', body: { mode: 'full', fresh: true } })
  })

  it('requests a publish with POST /api/publishing/publish-requests (202), also while one is running', async () => {
    const { fake, publish } = setup({ 'POST /api/publishing/publish-requests': { status: 202, json: fx.publishAcceptedJson } })
    await publish.publish()
    await publish.publish()
    expect(fake.calls.map((c) => c.body)).toEqual([undefined, undefined])
  })

  it('passes a refusal on with its message (a contributor publishing)', async () => {
    const { publish } = setup({
      'POST /api/publishing/publish-requests': { status: 403, json: fx.errorJson('FORBIDDEN', 'Editors only') },
    })
    await expect(publish.publish()).rejects.toEqual(new ApiError('Editors only', 403))
  })
})

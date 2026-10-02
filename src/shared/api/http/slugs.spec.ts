import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpSlugs } from './slugs'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, slugs: httpSlugs(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('HTTP slugs (US2)', () => {
  it('lists reserved engines from GET /api/engine-slugs, with the engine once initialized', async () => {
    const { slugs } = setup({
      'GET /api/engine-slugs': { json: [fx.reservedEngineJson, { ...fx.reservedEngineJson, slug: 'new-one', initialized: false, engine: null }] },
    })
    await expect(slugs.engines()).resolves.toEqual([
      expect.objectContaining({ slug: 'wordgarden', initialized: true, engine: expect.objectContaining({ title: 'Word Garden' }) }),
      { slug: 'new-one', initialized: false, engine: null },
    ])
  })

  it('lists reserved cores from the flat GET /api/core-slugs', async () => {
    const { fake, slugs } = setup({ 'GET /api/core-slugs': { json: [fx.coreSlugJson] } })
    await expect(slugs.cores()).resolves.toEqual([{ engineSlug: 'storybook', slug: 'the-lion' }])
    expect(fake.only()).toMatchObject({ path: '/api/core-slugs', query: {} })
  })

  it('reserves an engine slug with POST /api/engine-slugs, confirmed', async () => {
    const { fake, slugs } = setup({ 'POST /api/engine-slugs': { status: 201, json: fx.reservedEngineJson } })
    await slugs.reserveEngine('wordgarden')
    expect(fake.only()).toMatchObject({ method: 'POST', body: { slug: 'wordgarden', confirmed: true } })
  })

  it('reserves a core slug with POST /api/core-slugs, confirmed, passing a 409 on', async () => {
    const { fake, slugs } = setup({
      'POST /api/core-slugs': [
        { status: 201, json: fx.coreSlugJson },
        { status: 409, json: fx.errorJson('CONFLICT', 'Core slug "the-lion" is already reserved') },
      ],
    })
    await slugs.reserveCore('storybook', 'the-lion')
    expect(fake.calls[0]?.body).toEqual({ engineSlug: 'storybook', slug: 'the-lion', confirmed: true })
    await expect(slugs.reserveCore('storybook', 'the-lion')).rejects.toEqual(
      new ApiError('Core slug "the-lion" is already reserved', 409),
    )
  })
})

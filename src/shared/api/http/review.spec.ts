import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { httpReview } from './review'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, review: httpReview(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('HTTP review reads (Git Issue 61)', () => {
  it("reads the reviewer's languages", async () => {
    const { review } = setup({ 'GET /api/review/languages': { json: [fx.reviewLanguageJson] } })
    await expect(review.languages()).resolves.toEqual([fx.reviewLanguageJson])
  })

  it('reads a page of assets of one type, field for field', async () => {
    const { fake, review } = setup({ 'GET /api/review/assets': { json: fx.reviewAssetPageJson } })
    await expect(review.assets({ language: 'sw', type: 'grapheme', limit: 50, offset: 100 })).resolves.toEqual(fx.reviewAssetPageJson)
    expect(fake.only().url).toBe('/api/review/assets?language=sw&type=grapheme&limit=50&offset=100')
  })

  it('reads the games of a language', async () => {
    const { fake, review } = setup({ 'GET /api/review/games': { json: [fx.reviewGameJson] } })
    await expect(review.games('sw')).resolves.toEqual([fx.reviewGameJson])
    expect(fake.only().url).toBe('/api/review/games?language=sw')
  })
})

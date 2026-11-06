import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpSyllables } from './syllables'
import { createTransport } from './transport'

const S = '0b9d7c1e-0000-4000-8000-000000000501'
const syllableJson = { id: S, key: 'sw.syllable.ki', languageCode: 'sw', text: 'ki', hasAudio: false, createdAt: fx.T, updatedAt: fx.T }
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, syllables: httpSyllables(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}

describe('HTTP syllables (library contract §4)', () => {
  it('lists with GET /api/syllables?language= and reads one with GET /api/syllables/{id}', async () => {
    const { fake, syllables } = setup({ 'GET /api/syllables': { json: [syllableJson] }, [`GET /api/syllables/${S}`]: { json: syllableJson } })
    await expect(syllables.list('sw')).resolves.toEqual([syllableJson])
    expect(fake.calls[0]).toMatchObject({ method: 'GET', path: '/api/syllables', query: { language: 'sw' } })
    await expect(syllables.get(S)).resolves.toEqual(syllableJson)
  })

  it('creates with POST {languageCode, text} (201), passing a 409 on', async () => {
    const { fake, syllables } = setup({
      'POST /api/syllables': [{ status: 201, json: syllableJson }, { status: 409, json: fx.errorJson('CONFLICT', 'Syllable "ki" already exists') }],
    })
    await expect(syllables.create({ languageCode: 'sw', text: 'ki' })).resolves.toEqual(syllableJson)
    await expect(syllables.create({ languageCode: 'sw', text: 'ki' })).rejects.toEqual(new ApiError('Syllable "ki" already exists', 409))
    expect(fake.calls[0]?.body).toEqual({ languageCode: 'sw', text: 'ki' })
  })

  it('updates with PATCH (text only when given), deletes with 204 and passes 409 REFERENCED on', async () => {
    const { fake, syllables } = setup({
      [`PATCH /api/syllables/${S}`]: { json: syllableJson },
      [`DELETE /api/syllables/${S}`]: [{ status: 204 }, { status: 409, json: fx.errorJson('REFERENCED', 'In use', { contentCount: 2 }) }],
    })
    await syllables.update(S, { text: 'ka' })
    await syllables.update(S, {})
    await syllables.remove(S)
    await expect(syllables.remove(S)).rejects.toMatchObject({ status: 409, code: 'REFERENCED' })
    expect(fake.calls.filter((c) => c.method === 'PATCH').map((c) => c.body)).toEqual([{ text: 'ka' }, {}])
  })

  it('reads usages, uploads audio as multipart "file", removes it, and builds the audio address with a cache version', async () => {
    const { fake, syllables } = setup(
      {
        [`GET /api/syllables/${S}/usages`]: { json: [] },
        [`PUT /api/syllables/${S}/audio`]: { json: { ...syllableJson, hasAudio: true } },
        [`DELETE /api/syllables/${S}/audio`]: { status: 204 },
      },
      'https://api.test',
    )
    await expect(syllables.usages(S)).resolves.toEqual([])
    await expect(syllables.uploadAudio(S, new File(['id3'], 'ki.mp3', { type: 'audio/mpeg' }))).resolves.toMatchObject({ hasAudio: true })
    await syllables.removeAudio(S)
    expect([...(fake.calls[1]?.form?.keys() ?? [])]).toEqual(['file'])
    expect(syllables.audioUrl(S)).toBe(`https://api.test/api/syllables/${S}/audio`)
    expect(syllables.audioUrl(S, 'v 1')).toBe(`https://api.test/api/syllables/${S}/audio?v=v%201`)
  })
})

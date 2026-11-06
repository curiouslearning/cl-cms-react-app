import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { httpSentences } from './sentences'
import { createTransport } from './transport'

const S = '0b9d7c1e-0000-4000-8000-000000000601'
const sentenceJson = { id: S, key: 'sw.sentence.habari', languageCode: 'sw', text: 'Habari', gloss: 'Hello', hasAudio: true, createdAt: fx.T, updatedAt: fx.T }
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, sentences: httpSentences(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}

describe('HTTP sentences (library contract §5)', () => {
  it('lists and reads, decoding the gloss', async () => {
    const { fake, sentences } = setup({
      'GET /api/sentences': { json: [sentenceJson, { ...sentenceJson, id: 'x', gloss: null }] },
      [`GET /api/sentences/${S}`]: { json: sentenceJson },
    })
    const list = await sentences.list('sw')
    expect(list.map((s) => s.gloss)).toEqual(['Hello', null])
    expect(fake.calls[0]).toMatchObject({ path: '/api/sentences', query: { language: 'sw' } })
    await expect(sentences.get(S)).resolves.toEqual(sentenceJson)
  })

  it('creates with gloss only when given, and PATCH sends text and gloss only when given (null clears)', async () => {
    const { fake, sentences } = setup({ 'POST /api/sentences': { status: 201, json: sentenceJson }, [`PATCH /api/sentences/${S}`]: { json: sentenceJson } })
    await sentences.create({ languageCode: 'sw', text: 'Habari' })
    await sentences.create({ languageCode: 'sw', text: 'Habari', gloss: 'Hello' })
    await sentences.update(S, { gloss: null })
    await sentences.update(S, { text: 'Hujambo' })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { languageCode: 'sw', text: 'Habari' },
      { languageCode: 'sw', text: 'Habari', gloss: 'Hello' },
      { gloss: null },
      { text: 'Hujambo' },
    ])
  })

  it('deletes, reads usages, uploads and removes audio, and builds the audio address', async () => {
    const { fake, sentences } = setup(
      {
        [`DELETE /api/sentences/${S}`]: { status: 204 },
        [`GET /api/sentences/${S}/usages`]: { json: [] },
        [`PUT /api/sentences/${S}/audio`]: { json: sentenceJson },
        [`DELETE /api/sentences/${S}/audio`]: { status: 204 },
      },
      'https://api.test',
    )
    await sentences.remove(S)
    await expect(sentences.usages(S)).resolves.toEqual([])
    await sentences.uploadAudio(S, new File(['id3'], 'h.mp3', { type: 'audio/mpeg' }))
    await sentences.removeAudio(S)
    expect(fake.calls.map((c) => c.method)).toEqual(['DELETE', 'GET', 'PUT', 'DELETE'])
    expect(sentences.audioUrl(S, '1')).toBe(`https://api.test/api/sentences/${S}/audio?v=1`)
  })
})

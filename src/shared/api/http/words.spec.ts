import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { createTransport } from './transport'
import { httpWords } from './words'

const W = fx.wordJson.id
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, words: httpWords(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}
const decoded = {
  id: W,
  languageCode: 'en',
  text: 'cat',
  hasAudio: false,
  publicAudioUrl: null,
  gloss: 'a small furry pet',
  tags: ['animal'],
  segments: [
    {
      position: 0,
      sound: {
        id: fx.soundJson.id,
        graphemeId: fx.graphemeJson.id,
        phoneme: { id: fx.phonemeJson.id, label: '/k/', ipa: 'k' },
        hasAudio: true,
        sortOrder: 0,
        publicAudioUrl: fx.soundJson.publicAudioUrl,
        graphemeText: 'c',
      },
    },
  ],
  createdAt: fx.T,
  updatedAt: fx.T,
}

describe('HTTP words (spec 007, contract v1)', () => {
  it('lists with GET /api/words?language=', async () => {
    const { fake, words } = setup({ 'GET /api/words': { json: [fx.wordJson] } })
    await expect(words.list('en')).resolves.toEqual([decoded])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/words', query: { language: 'en' } })
  })

  it('reads one word with GET /api/words/{id}', async () => {
    const { words } = setup({ [`GET /api/words/${W}`]: { json: fx.wordJson } })
    await expect(words.get(W)).resolves.toEqual(decoded)
  })

  it('creates with POST /api/words {languageCode, text, segments: sound ids in order}, passing 400 and 409 on', async () => {
    const { fake, words } = setup({
      'POST /api/words': [
        { status: 201, json: fx.wordJson },
        { status: 409, json: fx.errorJson('CONFLICT', 'Word "cat" already exists') },
        { status: 400, json: fx.errorJson('VALIDATION', 'Sound of another language') },
      ],
    })
    await expect(words.create({ languageCode: 'en', text: 'cat', segments: ['s-c', 's-a', 's-t'] })).resolves.toEqual(decoded)
    await expect(words.create({ languageCode: 'en', text: 'cat', segments: [] })).rejects.toEqual(
      new ApiError('Word "cat" already exists', 409),
    )
    await expect(words.create({ languageCode: 'en', text: 'x', segments: ['s-z'] })).rejects.toEqual(
      new ApiError('Sound of another language', 400),
    )
    expect(fake.calls.map((c) => c.body)).toEqual([
      { languageCode: 'en', text: 'cat', segments: ['s-c', 's-a', 's-t'] },
      { languageCode: 'en', text: 'cat', segments: [] },
      { languageCode: 'en', text: 'x', segments: ['s-z'] },
    ])
  })

  it('updates with PATCH /api/words/{id}; segments, when sent, replace the whole list', async () => {
    const { fake, words } = setup({ [`PATCH /api/words/${W}`]: { json: fx.wordJson } })
    await words.update(W, { text: 'cats' })
    await words.update(W, { text: 'cat', segments: ['s-c'] })
    expect(fake.calls.map((c) => [c.method, c.body])).toEqual([
      ['PATCH', { text: 'cats' }],
      ['PATCH', { text: 'cat', segments: ['s-c'] }],
    ])
  })

  it('sends gloss and tags only when given ("" clears a gloss; tags replace the list)', async () => {
    const { fake, words } = setup({ 'POST /api/words': { status: 201, json: fx.wordJson }, [`PATCH /api/words/${W}`]: { json: fx.wordJson } })
    await words.create({ languageCode: 'en', text: 'cat', segments: [], gloss: 'pet', tags: ['a'] })
    await words.update(W, { gloss: '' })
    await words.update(W, { tags: [] })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { languageCode: 'en', text: 'cat', segments: [], gloss: 'pet', tags: ['a'] },
      { gloss: '' },
      { tags: [] },
    ])
  })

  it('deletes with DELETE /api/words/{id}', async () => {
    const { fake, words } = setup({ [`DELETE /api/words/${W}`]: { status: 204 } })
    await words.remove(W)
    expect(fake.only()).toMatchObject({ method: 'DELETE', path: `/api/words/${W}` })
  })

  it('uploads audio with PUT .../audio (multipart "file"), reads the Word back, and removes it with DELETE', async () => {
    const { fake, words } = setup({
      [`PUT /api/words/${W}/audio`]: [
        { json: fx.wordJson },
        { status: 415, json: fx.errorJson('UNSUPPORTED_MEDIA_TYPE', 'Use MP3, WAV, OGG or WebM') },
      ],
      [`DELETE /api/words/${W}/audio`]: { status: 204 },
    })
    const mp3 = new File(['id3'], 'cat.mp3', { type: 'audio/mpeg' })
    await expect(words.uploadAudio(W, mp3)).resolves.toEqual(decoded)
    await expect(words.uploadAudio(W, mp3, 'less echo')).rejects.toEqual(new ApiError('Use MP3, WAV, OGG or WebM', 415))
    await words.removeAudio(W)
    expect(fake.calls.map((c) => c.method)).toEqual(['PUT', 'PUT', 'DELETE'])
    expect([...(fake.calls[0]?.form?.keys() ?? [])]).toEqual(['file'])
    // Git Issue 39: a note goes along as a field.
    expect(fake.calls[1]?.form?.get('note')).toBe('less echo')
  })

  it('reports an audio answer that is not a Word as an unexpected answer', async () => {
    const { words } = setup({ [`PUT /api/words/${W}/audio`]: { json: fx.soundJson } })
    await expect(words.uploadAudio(W, new File(['a'], 'cat.mp3', { type: 'audio/mpeg' }))).rejects.toThrow(
      '($.languageCode: expected a string)',
    )
  })

  it('builds the authenticated audio address, with an optional cache version', () => {
    const { words } = setup({}, 'https://api.test')
    expect(words.audioUrl('w1')).toBe('https://api.test/api/words/w1/audio')
    expect(words.audioUrl('w1', 'x y')).toBe('https://api.test/api/words/w1/audio?v=x%20y')
  })

  it('reports a segment without its grapheme text as an unexpected answer', async () => {
    const { words } = setup({
      'GET /api/words': { json: [{ ...fx.wordJson, segments: [{ position: 0, sound: fx.soundJson }] }] },
    })
    await expect(words.list('en')).rejects.toThrow('($[0].segments[0].sound.graphemeText: expected a string)')
  })
})

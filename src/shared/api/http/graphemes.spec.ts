import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpGraphemes } from './graphemes'
import { createTransport } from './transport'

const G = fx.graphemeJson.id
const S = fx.soundJson.id
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, graphemes: httpGraphemes(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}
const decodedSound = { id: S, graphemeId: G, phoneme: { id: fx.phonemeJson.id, label: '/k/', ipa: 'k' }, hasAudio: true, sortOrder: 0, publicAudioUrl: fx.soundJson.publicAudioUrl }
const decoded = {
  id: G,
  languageCode: 'en',
  text: 'c',
  notes: 'hard and soft',
  hasImage: false,
  sounds: [decodedSound],
  createdAt: fx.T,
  updatedAt: fx.T,
}
const mp3 = () => new File(['id3'], 'k.mp3', { type: 'audio/mpeg' })

describe('HTTP graphemes (spec 007, contract v1)', () => {
  it('lists a language\'s graphemes with GET /api/graphemes?language=, dropping fields the SPA does not use', async () => {
    const { fake, graphemes } = setup({ 'GET /api/graphemes': { json: [fx.graphemeJson] } })
    await expect(graphemes.list('en')).resolves.toEqual([decoded])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/graphemes', query: { language: 'en' } })
  })

  it('reads one grapheme with GET /api/graphemes/{id}, passing a 404 on', async () => {
    const { graphemes } = setup({
      [`GET /api/graphemes/${G}`]: { json: fx.graphemeJson },
      'GET /api/graphemes/missing': { status: 404, json: fx.errorJson('NOT_FOUND', 'Grapheme not found') },
    })
    await expect(graphemes.get(G)).resolves.toEqual(decoded)
    await expect(graphemes.get('missing')).rejects.toEqual(new ApiError('Grapheme not found', 404))
  })

  it('creates with POST /api/graphemes {languageCode, text, notes?}', async () => {
    const { fake, graphemes } = setup({
      'POST /api/graphemes': { status: 201, json: fx.graphemeJson, headers: { Location: `/api/graphemes/${G}` } },
    })
    await expect(graphemes.create({ languageCode: 'en', text: 'c', notes: 'hard and soft' })).resolves.toEqual(decoded)
    await graphemes.create({ languageCode: 'en', text: 'c' })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { languageCode: 'en', text: 'c', notes: 'hard and soft' },
      { languageCode: 'en', text: 'c' },
    ])
  })

  it('passes a duplicate (409) on with the server\'s message', async () => {
    const { graphemes } = setup({
      'POST /api/graphemes': { status: 409, json: fx.errorJson('CONFLICT', 'Grapheme "c" already exists') },
    })
    await expect(graphemes.create({ languageCode: 'en', text: 'c' })).rejects.toEqual(new ApiError('Grapheme "c" already exists', 409))
  })

  it('updates only the given fields with PATCH /api/graphemes/{id}', async () => {
    const { fake, graphemes } = setup({ [`PATCH /api/graphemes/${G}`]: { json: fx.graphemeJson } })
    await graphemes.update(G, { notes: 'n' })
    await graphemes.update(G, { text: 'k', notes: '' })
    expect(fake.calls.map((c) => [c.method, c.body])).toEqual([
      ['PATCH', { notes: 'n' }],
      ['PATCH', { text: 'k', notes: '' }],
    ])
  })

  it('deletes with DELETE /api/graphemes/{id}, passing an "in use" 409 on', async () => {
    const { fake, graphemes } = setup({
      'DELETE /api/graphemes/g1': { status: 204 },
      'DELETE /api/graphemes/g2': { status: 409, json: fx.errorJson('CONFLICT', 'Grapheme "c" is used by 2 words') },
    })
    await expect(graphemes.remove('g1')).resolves.toBeUndefined()
    await expect(graphemes.remove('g2')).rejects.toEqual(new ApiError('Grapheme "c" is used by 2 words', 409))
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['DELETE /api/graphemes/g1', 'DELETE /api/graphemes/g2'])
  })

  it('uploads an image with PUT .../image as the multipart field "file" and reads the grapheme back', async () => {
    const { fake, graphemes } = setup({ [`PUT /api/graphemes/${G}/image`]: { json: { ...fx.graphemeJson, hasImage: true } } })
    const png = new File(['png'], 'c.png', { type: 'image/png' })
    await expect(graphemes.uploadImage(G, png)).resolves.toMatchObject({ hasImage: true })
    const call = fake.only()
    expect(call.method).toBe('PUT')
    expect(call.form?.get('file')).toBeInstanceOf(File)
    expect([...(call.form?.keys() ?? [])]).toEqual(['file'])
    expect(call.headers['content-type']).toBeUndefined()
  })

  it('passes file refusals (413, 415) on with the server\'s message', async () => {
    const { graphemes } = setup({
      [`PUT /api/graphemes/${G}/image`]: [
        { status: 415, json: fx.errorJson('UNSUPPORTED_MEDIA_TYPE', 'Use PNG, JPEG or WebP') },
        { status: 413, json: fx.errorJson('PAYLOAD_TOO_LARGE', 'The limit is 5 MB') },
      ],
    })
    const gif = new File(['gif'], 'c.gif', { type: 'image/gif' })
    await expect(graphemes.uploadImage(G, gif)).rejects.toEqual(new ApiError('Use PNG, JPEG or WebP', 415))
    await expect(graphemes.uploadImage(G, gif)).rejects.toEqual(new ApiError('The limit is 5 MB', 413))
  })

  it('removes the image with DELETE .../image', async () => {
    const { fake, graphemes } = setup({ [`DELETE /api/graphemes/${G}/image`]: { status: 204 } })
    await graphemes.removeImage(G)
    expect(fake.only()).toMatchObject({ method: 'DELETE', path: `/api/graphemes/${G}/image` })
  })

  it('builds the authenticated file addresses, with an optional cache version, without a request', () => {
    const { fake, graphemes } = setup({}, 'https://api.test')
    expect(graphemes.imageUrl('g 1')).toBe('https://api.test/api/graphemes/g%201/image')
    expect(graphemes.imageUrl('g1', '2026-10-01T09:00:00.000Z')).toBe(
      'https://api.test/api/graphemes/g1/image?v=2026-10-01T09%3A00%3A00.000Z',
    )
    expect(graphemes.soundAudioUrl('g1', 's1', '3')).toBe('https://api.test/api/graphemes/g1/sounds/s1/audio?v=3')
    expect(fake.calls).toHaveLength(0)
  })

  it('adds a sound with POST .../sounds {phonemeId}, passing 400 and 409 on', async () => {
    const { fake, graphemes } = setup({
      [`POST /api/graphemes/${G}/sounds`]: [
        { status: 201, json: fx.soundJson },
        { status: 409, json: fx.errorJson('CONFLICT', 'Already has /k/') },
        { status: 400, json: fx.errorJson('VALIDATION', 'Phoneme of another language') },
      ],
    })
    await expect(graphemes.addSound(G, 'p1')).resolves.toEqual(decodedSound)
    await expect(graphemes.addSound(G, 'p1')).rejects.toEqual(new ApiError('Already has /k/', 409))
    await expect(graphemes.addSound(G, 'p9')).rejects.toEqual(new ApiError('Phoneme of another language', 400))
    expect(fake.calls[0]?.body).toEqual({ phonemeId: 'p1' })
  })

  it('updates a sound with PATCH .../sounds/{soundId} and removes it with DELETE, passing an "in use" 409 on', async () => {
    const { fake, graphemes } = setup({
      [`PATCH /api/graphemes/${G}/sounds/${S}`]: { json: fx.soundJson },
      [`DELETE /api/graphemes/${G}/sounds/${S}`]: [{ status: 204 }, { status: 409, json: fx.errorJson('CONFLICT', 'Used by cat') }],
    })
    await graphemes.updateSound(G, S, { sortOrder: 2 })
    await graphemes.updateSound(G, S, { phonemeId: 'p2' })
    await graphemes.removeSound(G, S)
    await expect(graphemes.removeSound(G, S)).rejects.toEqual(new ApiError('Used by cat', 409))
    expect(fake.calls.map((c) => [c.method, c.body])).toEqual([
      ['PATCH', { sortOrder: 2 }],
      ['PATCH', { phonemeId: 'p2' }],
      ['DELETE', undefined],
      ['DELETE', undefined],
    ])
  })

  it('uploads a sound\'s audio with PUT .../audio (multipart "file"), reads the Sound back, and removes it', async () => {
    const { fake, graphemes } = setup({
      [`PUT /api/graphemes/${G}/sounds/${S}/audio`]: { json: fx.soundJson },
      [`DELETE /api/graphemes/${G}/sounds/${S}/audio`]: { status: 204 },
    })
    await expect(graphemes.uploadSoundAudio(G, S, mp3())).resolves.toEqual(decodedSound)
    await graphemes.removeSoundAudio(G, S)
    expect(fake.calls.map((c) => c.method)).toEqual(['PUT', 'DELETE'])
    expect([...(fake.calls[0]?.form?.keys() ?? [])]).toEqual(['file'])
  })

  it('reports a sound-audio answer that is not a Sound as an unexpected answer', async () => {
    const { graphemes } = setup({ [`PUT /api/graphemes/${G}/sounds/${S}/audio`]: { json: { ...fx.soundJson, hasAudio: 'yes' } } })
    await expect(graphemes.uploadSoundAudio(G, S, mp3())).rejects.toThrow('($.hasAudio: expected a boolean)')
  })

  it('reports a grapheme of the wrong shape as an unexpected answer, naming the field', async () => {
    const { graphemes } = setup({
      'GET /api/graphemes': { json: [{ ...fx.graphemeJson, sounds: [{ ...fx.soundJson, phoneme: null }] }] },
    })
    await expect(graphemes.list('en')).rejects.toThrow(
      'The CMS server sent an unexpected answer ($[0].sounds[0].phoneme: expected an object).',
    )
  })

  it('reads where a grapheme and one of its sounds are used (spec 013, contract v5 §8.5)', async () => {
    const used = { appId: 'a1', appName: 'FTM', contentId: 'c1', contentName: 'English', langCode: 'en', contentVersionId: 'v1', schemaRevision: 2, schemaVersion: '3.0.0', active: false, references: [{ path: '/a', type: 'sound', id: 's1' }] }
    const fake = fakeFetch({ 'GET /api/graphemes/g1/usages': { json: [used] }, 'GET /api/graphemes/g1/sounds/s1/usages': { json: [] } })
    const api = httpGraphemes(createTransport({ baseUrl: '', fetch: fake.fetch }), '')
    await expect(api.usages('g1')).resolves.toEqual([used])
    await expect(api.soundUsages('g1', 's1')).resolves.toEqual([])
  })

  it('keeps a reference kind it does not know as a plain string (the contract leaves the set open) (T028)', async () => {
    const used = { appId: 'a1', appName: 'FTM', contentId: 'c1', contentName: 'English', langCode: 'en', contentVersionId: 'v1', schemaRevision: 2, schemaVersion: '3.0.0', active: false, references: [{ path: '/a', type: 'phrase', id: 'p1' }] }
    const fake = fakeFetch({ 'GET /api/graphemes/g1/usages': { json: [used] } })
    const api = httpGraphemes(createTransport({ baseUrl: '', fetch: fake.fetch }), '')
    await expect(api.usages('g1')).resolves.toEqual([used])
  })
})

import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpPhonemes } from './phonemes'
import { createTransport } from './transport'

const P = fx.phonemeJson.id
const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, phonemes: httpPhonemes(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}
const decoded = { id: P, languageCode: 'en', label: '/k/', ipa: 'k' }

describe('HTTP phonemes (spec 007, contract v1)', () => {
  it('lists with GET /api/phonemes?language=', async () => {
    const { fake, phonemes } = setup({ 'GET /api/phonemes': { json: [fx.phonemeJson, { ...fx.phonemeJson, ipa: null }] } })
    await expect(phonemes.list('en')).resolves.toEqual([decoded, { ...decoded, ipa: null }])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/phonemes', query: { language: 'en' } })
  })

  it('creates with POST /api/phonemes {languageCode, label, ipa?}, passing a duplicate (409) on', async () => {
    const { fake, phonemes } = setup({
      'POST /api/phonemes': [
        { status: 201, json: fx.phonemeJson },
        { status: 201, json: fx.phonemeJson },
        { status: 409, json: fx.errorJson('CONFLICT', 'Phoneme "/k/" already exists') },
      ],
    })
    await expect(phonemes.create({ languageCode: 'en', label: '/k/', ipa: 'k' })).resolves.toEqual(decoded)
    await phonemes.create({ languageCode: 'en', label: '/k/' })
    await expect(phonemes.create({ languageCode: 'en', label: '/k/' })).rejects.toEqual(
      new ApiError('Phoneme "/k/" already exists', 409),
    )
    expect(fake.calls.slice(0, 2).map((c) => c.body)).toEqual([
      { languageCode: 'en', label: '/k/', ipa: 'k' },
      { languageCode: 'en', label: '/k/' },
    ])
  })

  it('updates with PATCH /api/phonemes/{id}, sending a cleared IPA as null', async () => {
    const { fake, phonemes } = setup({ [`PATCH /api/phonemes/${P}`]: { json: fx.phonemeJson } })
    await phonemes.update(P, { ipa: null })
    await phonemes.update(P, { label: '/c/' })
    expect(fake.calls.map((c) => [c.method, c.body])).toEqual([
      ['PATCH', { ipa: null }],
      ['PATCH', { label: '/c/' }],
    ])
  })

  it('deletes with DELETE /api/phonemes/{id}, passing an "in use" 409 on', async () => {
    const { phonemes } = setup({
      'DELETE /api/phonemes/p1': { status: 204 },
      'DELETE /api/phonemes/p2': { status: 409, json: fx.errorJson('CONFLICT', 'Used by 1 sound') },
    })
    await expect(phonemes.remove('p1')).resolves.toBeUndefined()
    await expect(phonemes.remove('p2')).rejects.toEqual(new ApiError('Used by 1 sound', 409))
  })
})

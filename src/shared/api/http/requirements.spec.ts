import { fakeFetch } from '@/test/fakeFetch'

import { httpRequirements } from './requirements'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, requirements: httpRequirements(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const answer = {
  langCode: 'en',
  published: true,
  assets: [
    { key: 'en.grapheme.a', type: 'grapheme', size: 1300 },
    { key: 'en.word.cat', type: 'word', size: null },
  ],
  estimate: { bytes: 1300, unknownSizes: 1, note: 'Library assets only.' },
  apps: [
    {
      appId: 'ftm::en',
      engine: 'ftm',
      book: null,
      title: 'Feed The Monster',
      status: 'blocking',
      message: null,
      rules: [
        {
          key: 'letters',
          label: 'Letters with their sounds',
          assetType: 'grapheme',
          needed: 2,
          matching: 2,
          passing: 1,
          short: 1,
          status: 'blocking',
          note: null,
          failing: [{ key: 'en.grapheme.q', text: 'q', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }],
        },
      ],
    },
    { appId: 'crwp:the-cat::en', engine: 'crwp', book: 'the-cat', title: 'The Cat', status: 'check-failed', message: 'Unknown book', rules: [] },
  ],
}

describe('HTTP language assets (CLT-130)', () => {
  it("reads a language's asset set, estimate and app checks from GET /api/languages/{code}/assets", async () => {
    const { fake, requirements } = setup({ 'GET /api/languages/en/assets': { json: answer } })
    await expect(requirements.languageAssets('en')).resolves.toEqual(answer)
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /api/languages/en/assets'])
  })

  it('encodes the language code in the path', async () => {
    const { fake, requirements } = setup({ 'GET /api/languages/pt%20br/assets': { json: { ...answer, langCode: 'pt br' } } })
    await requirements.languageAssets('pt br')
    expect(fake.calls.map((c) => c.path)).toEqual(['/api/languages/pt%20br/assets'])
  })

  it('refuses an answer with an unknown app status', async () => {
    const bad = { ...answer, apps: [{ ...answer.apps[1], status: 'maybe' }] }
    const { requirements } = setup({ 'GET /api/languages/en/assets': { json: bad } })
    await expect(requirements.languageAssets('en')).rejects.toThrow()
  })
})

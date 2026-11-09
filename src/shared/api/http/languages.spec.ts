import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpLanguages } from './languages'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, languages: httpLanguages(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const input = { displayName: 'Yoruba', displayNameNative: 'Èdè Yorùbá', description: 'West Africa' }

describe('HTTP languages (US2)', () => {
  it('lists languages from GET /api/languages, without and with counts', async () => {
    const { fake, languages } = setup({ 'GET /api/languages': { json: [fx.languageJson] } })
    await expect(languages.list()).resolves.toEqual([
      expect.objectContaining({
        code: 'sw',
        status: 'active',
        allowedTransitions: ['draft', 'retired'],
        script: 'Latin',
        direction: 'ltr',
        counts: { graphemes: 30, phonemes: 28, words: 512, sentences: 12 },
      }),
    ])
    await expect(languages.listWithCounts()).resolves.toEqual([
      expect.objectContaining({ code: 'sw', gamesInProduction: 2, gamesInDevelopment: 1 }),
    ])
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /api/languages', 'GET /api/languages'])
  })

  it('sends the status filter as a comma-separated query only when given', async () => {
    const { fake, languages } = setup({ 'GET /api/languages': { json: [fx.languageJson] } })
    await languages.list({ status: ['draft', 'active'] })
    await languages.list()
    expect(fake.calls.map((c) => c.query)).toEqual([{ status: 'draft,active' }, {}])
  })

  it('asks for every language when the status filter is empty, and encodes each status', async () => {
    const { fake, languages } = setup({ 'GET /api/languages': { json: [fx.languageJson] } })
    await languages.list({ status: [] })
    // @ts-expect-error an unusual value must still be encoded, not break the query
    await languages.list({ status: ['a b', 'c&d'] })
    expect(fake.calls.map((c) => c.url)).toEqual(['/api/languages', '/api/languages?status=a%20b,c%26d'])
  })

  it('creates a language with POST /api/languages', async () => {
    const { fake, languages } = setup({ 'POST /api/languages': { status: 201, json: { ...fx.languageJson, code: 'yo' } } })
    await languages.create({ code: 'yo', ...input })
    expect(fake.only()).toMatchObject({ method: 'POST', path: '/api/languages', body: { code: 'yo', ...input } })
  })

  it('sends script and direction on create and update, and only the keys the strict API accepts', async () => {
    const { fake, languages } = setup({
      'POST /api/languages': { status: 201, json: fx.languageJson },
      'PATCH /api/languages/yo': { json: fx.languageJson },
    })
    await languages.create({ code: 'yo', ...input, script: 'Arabic', direction: 'rtl' })
    await languages.update('yo', { ...input, script: 'Bengali', direction: 'ltr' })
    const [create, update] = fake.calls
    expect(create?.body).toEqual({ code: 'yo', ...input, script: 'Arabic', direction: 'rtl' })
    expect(update?.body).toEqual({ ...input, script: 'Bengali', direction: 'ltr' })
    expect(Object.keys(create?.body as object)).not.toContain('status')
  })

  it('updates the display fields with PATCH /api/languages/{code}', async () => {
    const { fake, languages } = setup({ 'PATCH /api/languages/haitian-creole': { json: fx.languageJson } })
    await languages.update('haitian-creole', input)
    expect(fake.only()).toMatchObject({ method: 'PATCH', path: '/api/languages/haitian-creole', body: input })
  })

  it('changes the status with POST /api/languages/{code}/status and passes the API refusals on', async () => {
    const { fake, languages } = setup({
      'POST /api/languages/sw/status': { json: { ...fx.languageJson, status: 'retired', allowedTransitions: ['active'] } },
      'POST /api/languages/zu/status': {
        status: 409,
        json: fx.errorJson('CONFLICT', 'Cannot change language "zu" from retired to draft'),
      },
      'POST /api/languages/nope/status': { status: 404, json: fx.errorJson('NOT_FOUND', 'Language "nope" not found') },
    })
    await expect(languages.setStatus('sw', 'retired')).resolves.toMatchObject({ status: 'retired', allowedTransitions: ['active'] })
    expect(fake.only()).toMatchObject({ method: 'POST', path: '/api/languages/sw/status', body: { status: 'retired' } })
    await expect(languages.setStatus('zu', 'draft')).rejects.toEqual(new ApiError('Cannot change language "zu" from retired to draft', 409))
    await expect(languages.setStatus('nope', 'active')).rejects.toMatchObject({ status: 404 })
  })

  it('seeds from the English template with POST /api/languages/{code}/seed-from-template', async () => {
    const { fake, languages } = setup({
      'POST /api/languages/zu/seed-from-template': { json: { words: 120, sentences: 40 } },
      'POST /api/languages/sw/seed-from-template': { status: 409, json: fx.errorJson('CONFLICT', 'Language "sw" is not in setup') },
    })
    await expect(languages.seedFromTemplate('zu')).resolves.toEqual({ words: 120, sentences: 40 })
    expect(fake.only()).toMatchObject({ method: 'POST', path: '/api/languages/zu/seed-from-template', body: undefined })
    await expect(languages.seedFromTemplate('sw')).rejects.toEqual(new ApiError('Language "sw" is not in setup', 409))
  })

  it('deletes with DELETE /api/languages/{code}, passing a 409 on with its message', async () => {
    const { fake, languages } = setup({
      'DELETE /api/languages/zu': { status: 204 },
      'DELETE /api/languages/en': { status: 409, json: fx.errorJson('CONFLICT', 'Language "en" has 3 language packs') },
    })
    await expect(languages.remove('zu')).resolves.toBeUndefined()
    await expect(languages.remove('en')).rejects.toEqual(new ApiError('Language "en" has 3 language packs', 409))
    expect(fake.calls.map((c) => c.method)).toEqual(['DELETE', 'DELETE'])
  })

  it('reports a list of the wrong shape as an unexpected answer', async () => {
    const { languages } = setup({ 'GET /api/languages': { json: { languages: [fx.languageJson] } } })
    await expect(languages.list()).rejects.toThrow('The CMS server sent an unexpected answer ($: expected an array).')
  })
})

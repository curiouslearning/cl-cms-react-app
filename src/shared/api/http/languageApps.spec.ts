import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpLanguageApps } from './languageApps'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, languageApps: httpLanguageApps(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

/** One app as the API answers it (contracts/language-apps-api.md). */
const appJson = {
  appKey: 'word-garden:the-fox',
  appId: 'word-garden:the-fox::sw',
  engineSlug: 'word-garden',
  bookSlug: 'the-fox',
  state: 'on',
  title: 'The Fox',
  defaultTitle: 'The Fox',
  isDefaultTitle: true,
  order: null,
  packs: [
    { kind: 'engine', id: 'e1', version: 3, size: 100 },
    { kind: 'core', id: 'c1', version: 2, size: null },
    { kind: 'lang', id: 'l1', version: 5, size: 50 },
  ],
  icon: { path: 'static/icons/l1.png', size: 10, sha256: 'abc' },
  engine: { orientation: 'landscape', userType: 'child', cacheable: true, urlTemplate: 'https://x/{lang}', url: 'https://x/sw' },
  problems: [
    { code: 'missing-runtime', missing: 'engine-pack' },
    { code: 'invalid-engine-settings', field: 'url', reason: 'not an absolute http(s) URL' },
    { code: 'missing-book-pack', bookSlug: 'the-fox' },
    { code: 'missing-icon', pack: { id: 'l1', kind: 'lang', version: 5 } },
    { code: 'pack-not-ready', pack: { id: 'c1', kind: 'core', version: 2 } },
  ],
  visible: false,
}
const listJson = { langCode: 'sw', apps: [appJson], visibleCount: 0 }

const decodedApp = {
  appKey: 'word-garden:the-fox',
  appId: 'word-garden:the-fox::sw',
  engineSlug: 'word-garden',
  bookSlug: 'the-fox',
  state: 'on',
  title: 'The Fox',
  defaultTitle: 'The Fox',
  isDefaultTitle: true,
  order: null,
  packs: appJson.packs,
  hasIcon: true,
  problems: appJson.problems,
  visible: false,
}

describe('HTTP language apps (spec 024)', () => {
  it('reads the app list from GET /api/languages/:code/apps, field for field', async () => {
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json: listJson } })
    await expect(languageApps.list('sw')).resolves.toEqual({ langCode: 'sw', apps: [decodedApp], visibleCount: 0, manifest: null })
  })

  it('reads the language manifest the list is (Git Issue 124): its id, version and state; null or absent is none', async () => {
    const manifest = { id: 'm1', version: 4, state: 'qa' }
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json: { ...listJson, manifest } } })
    await expect(languageApps.list('sw')).resolves.toMatchObject({ manifest })
    const none = setup({ 'GET /api/languages/sw/apps': { json: { ...listJson, manifest: null } } })
    await expect(none.languageApps.list('sw')).resolves.toMatchObject({ manifest: null })
    const bad = setup({ 'GET /api/languages/sw/apps': { json: { ...listJson, manifest: { id: 'm1', version: 4, state: 'gone' } } } })
    await expect(bad.languageApps.list('sw')).rejects.toThrow()
  })

  it('reads a manifest an API from before manifest states sends with no state as a state of null (Git Issue 124)', async () => {
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json: { ...listJson, manifest: { id: 'm1', version: 4 } } } })
    await expect(languageApps.list('sw')).resolves.toMatchObject({ manifest: { id: 'm1', version: 4, state: null } })
  })

  it('keeps a problem code it does not know, so a new API code never breaks the page', async () => {
    const json = { ...listJson, apps: [{ ...appJson, icon: null, problems: [{ code: 'future-thing', extra: 1 }] }] }
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json } })
    const list = await languageApps.list('sw')
    expect(list.apps[0]).toMatchObject({ hasIcon: false, problems: [{ code: 'other', unknownCode: 'future-thing' }] })
  })

  it('rejects a malformed answer', async () => {
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json: { langCode: 'sw', apps: [{ appKey: 1 }], visibleCount: 0 } } })
    await expect(languageApps.list('sw')).rejects.toThrow()
  })

  it('sets the state with PUT …/apps/:appKey/state, the app key encoded, and answers the list', async () => {
    const { fake, languageApps } = setup({ 'PUT /api/languages/sw/apps/word-garden%3Athe-fox/state': { json: listJson } })
    await expect(languageApps.setState('sw', 'word-garden:the-fox', 'off')).resolves.toMatchObject({ langCode: 'sw' })
    expect(fake.only().body).toEqual({ state: 'off' })
  })

  it('sets or clears the title with PUT …/apps/:appKey/title', async () => {
    const { fake, languageApps } = setup({ 'PUT /api/languages/sw/apps/feed-the-monster/title': [{ json: listJson }, { json: listJson }] })
    await languageApps.setTitle('sw', 'feed-the-monster', 'Monster')
    await languageApps.setTitle('sw', 'feed-the-monster', null)
    expect(fake.calls.map((c) => c.body)).toEqual([{ title: 'Monster' }, { title: null }])
  })

  it('saves the whole order in one PUT …/apps/order', async () => {
    const { fake, languageApps } = setup({ 'PUT /api/languages/sw/apps/order': { json: listJson } })
    await languageApps.setOrder('sw', ['b', 'a'])
    expect(fake.only().body).toEqual({ appKeys: ['b', 'a'] })
  })

  it('resets an app with DELETE …/apps/:appKey/override (204)', async () => {
    const { fake, languageApps } = setup({ 'DELETE /api/languages/sw/apps/word-garden%3Athe-fox/override': { status: 204 } })
    await expect(languageApps.reset('sw', 'word-garden:the-fox')).resolves.toBeUndefined()
    expect(fake.only().method).toBe('DELETE')
  })

  it('passes a refusal on with its status and message', async () => {
    const { languageApps } = setup({
      'PUT /api/languages/sw/apps/order': { status: 400, json: { error: { code: 'VALIDATION_ERROR', message: 'appKeys must name every app' } } },
    })
    const error: unknown = await languageApps.setOrder('sw', []).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400 })
  })
})

describe('HTTP language apps: problems that change shape (spec 024, T015)', () => {
  it('keeps a known problem code with unexpected fields as an unknown one, so the list still loads', async () => {
    const json = { ...listJson, apps: [{ ...appJson, problems: [{ code: 'missing-runtime', missing: 'something-new' }, { code: 'missing-icon' }] }] }
    const { languageApps } = setup({ 'GET /api/languages/sw/apps': { json } })
    const list = await languageApps.list('sw')
    expect(list.apps[0]?.problems).toEqual([
      { code: 'other', unknownCode: 'missing-runtime' },
      { code: 'other', unknownCode: 'missing-icon' },
    ])
  })
})

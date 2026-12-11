import { fakeFetch } from '@/test/fakeFetch'

import { httpActivityLibrary } from './activityLibrary'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, activityLibrary: httpActivityLibrary(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

/** One version as the API answers it (`TierVersion`). */
const version = {
  id: 'i2',
  version: 2,
  versionNotes: 'Faster boot',
  size: 1000,
  packBytes: 2000,
  fileCount: 12,
  hasIcon: false,
  uploadedBy: 'someone@example.org',
  createdAt: '2026-12-01T10:00:00.000Z',
}
const older = { ...version, id: 'i1', version: 1, versionNotes: '', packBytes: null, fileCount: null, uploadedBy: null }
const language = { langCode: 'sw', languageDisplayName: 'Swahili', lang: { count: 1, newest: version } }
const book = { slug: 'the-fox', title: 'The Fox', initialized: true, core: { count: 0, newest: null }, languages: [language] }
const treeJson = {
  engines: [
    { slug: 'wg', title: 'Word Garden', kind: 'book-player', initialized: true, engine: { count: 2, newest: version }, books: [book], languages: [] },
    { slug: 'hop', title: 'hop', kind: 'game', initialized: false, engine: { count: 0, newest: null }, books: [], languages: [] },
  ],
}

const engineJson = {
  slug: 'wg',
  title: 'Word Garden',
  kind: 'book-player',
  initialized: true,
  engine: { count: 2, newest: version },
  languages: [],
  settings: { orientation: 'landscape', userType: 'child', cacheable: true, urlTemplate: 'https://wg.example.org/{book}/?cr_lang={lang}' },
  versions: [version, older],
  requirements: { source: 'admin', revision: 2, ruleCount: 4 },
  books: [{ ...book, versions: [], requirements: null }],
}

const check = {
  appId: 'wg:the-fox::sw',
  engine: 'wg',
  book: 'the-fox',
  title: 'The Fox',
  status: 'blocking',
  message: null,
  rules: [
    {
      key: 'letters',
      label: 'Letters with sounds',
      assetType: 'grapheme',
      needed: 20,
      matching: 18,
      passing: 17,
      short: 3,
      status: 'blocking',
      note: null,
      failing: [{ key: 'sw.grapheme.a', text: 'a', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }],
    },
  ],
}
const app = {
  appKey: 'wg:the-fox',
  state: 'on',
  title: 'The Fox',
  visible: false,
  problems: [{ code: 'missing-icon', pack: { id: 'i2', kind: 'lang', version: 2 } }],
  packs: [{ kind: 'lang', id: 'i2', version: 2, size: null }],
}
const languageJson = {
  engine: { slug: 'wg', title: 'Word Garden', kind: 'book-player' },
  book: { slug: 'the-fox', title: 'The Fox' },
  language: { code: 'sw', displayName: 'Swahili' },
  versions: [version],
  app,
  library: check,
}

describe('HTTP activity library (Git Issue #46)', () => {
  it('reads the tree from GET /api/activity-library, field for field', async () => {
    const { activityLibrary } = setup({ 'GET /api/activity-library': { json: treeJson } })
    await expect(activityLibrary.tree()).resolves.toEqual(treeJson)
  })

  it('reads an engine from GET /api/activity-library/:engine, with its settings, versions and lists', async () => {
    const { activityLibrary, fake } = setup({ 'GET /api/activity-library/w%20g': { json: engineJson } })
    await expect(activityLibrary.engine('w g')).resolves.toEqual(engineJson)
    expect(fake.calls[0]?.path).toBe('/api/activity-library/w%20g')
  })

  it('reads a game’s language tier without ?book= and a book’s with it', async () => {
    const { activityLibrary, fake } = setup({ 'GET /api/activity-library/wg/languages/sw': { json: languageJson } })
    await expect(activityLibrary.language('wg', 'sw', 'the-fox')).resolves.toEqual(languageJson)
    await activityLibrary.language('wg', 'sw', null)
    expect(fake.calls.map((c) => c.query)).toEqual([{ book: 'the-fox' }, {}])
  })

  it('reads a tier with no app and no check', async () => {
    const json = { ...languageJson, book: null, app: null, library: null }
    const { activityLibrary } = setup({ 'GET /api/activity-library/wg/languages/sw': { json } })
    await expect(activityLibrary.language('wg', 'sw', null)).resolves.toEqual(json)
  })

  it('keeps an app problem code it does not know, so a new API code never breaks the page', async () => {
    const json = { ...languageJson, app: { ...app, problems: [{ code: 'future-thing', extra: 1 }] } }
    const { activityLibrary } = setup({ 'GET /api/activity-library/wg/languages/sw': { json } })
    const detail = await activityLibrary.language('wg', 'sw', 'the-fox')
    expect(detail.app?.problems).toEqual([{ code: 'other', unknownCode: 'future-thing' }])
  })

  it('rejects a malformed answer', async () => {
    const { activityLibrary } = setup({
      'GET /api/activity-library': { json: { engines: [{ ...treeJson.engines[0], kind: 'puzzle' }] } },
      'GET /api/activity-library/wg': { json: { ...engineJson, versions: [{ id: 1 }] } },
    })
    await expect(activityLibrary.tree()).rejects.toThrow()
    await expect(activityLibrary.engine('wg')).rejects.toThrow()
  })
})

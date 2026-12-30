import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError, NetworkError } from '../errors'
import { httpContent } from './content'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, content: httpContent(createTransport({ baseUrl: '', fetch: fake.fetch }), '', fake.fetch) }
}

const id = fx.contentItemJson.id

describe('HTTP content (US2)', () => {
  it('lists the inventory from GET /api/content-items', async () => {
    const { fake, content } = setup({ 'GET /api/content-items': { json: [fx.contentItemJson] } })
    await expect(content.inventory()).resolves.toEqual([expect.objectContaining({ id, hasIcon: true })])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/content-items', query: {} })
  })

  it('reads one version, and what it was made from in one language (Git Issue 58)', async () => {
    const { fake, content } = setup({
      [`GET /api/content-items/${id}`]: { json: fx.contentItemJson },
      [`GET /api/content-items/${id}/provenance`]: { json: fx.contentItemProvenanceJson },
    })
    await expect(content.item(id)).resolves.toMatchObject({ id, version: 3 })
    const { origin, published } = fx.contentItemProvenanceJson
    const { kind: _kind, snapshotId: _snapshot, ...uploaded } = origin
    await expect(content.provenance(id, { revision: 4, langCode: 'sw' })).resolves.toEqual({ origin: uploaded, published })
    expect(fake.calls.at(-1)).toMatchObject({ method: 'GET', query: { revision: '4', langCode: 'sw' } })
    await content.provenance(id)
    expect(fake.calls.at(-1)).toMatchObject({ query: {} })
  })

  it('lists engines from GET /api/engines', async () => {
    const { content } = setup({ 'GET /api/engines': { json: [fx.engineJson] } })
    await expect(content.engines()).resolves.toEqual([expect.objectContaining({ slug: 'wordgarden', orientation: 'landscape' })])
  })

  it('sets an orientation with PATCH /api/engines/{slug} and returns the saved one', async () => {
    const { fake, content } = setup({ 'PATCH /api/engines/wordgarden': { json: { ...fx.engineJson, orientation: 'auto' } } })
    await expect(content.setOrientation('wordgarden', 'auto')).resolves.toBe('auto')
    expect(fake.only()).toMatchObject({ method: 'PATCH', body: { orientation: 'auto' } })
  })

  it('saves notes with PATCH /api/content-items/{id} and returns the trimmed notes', async () => {
    const { fake, content } = setup({ [`PATCH /api/content-items/${id}`]: { json: { ...fx.contentItemJson, versionNotes: 'Trimmed' } } })
    await expect(content.updateNotes(id, '  Trimmed  ')).resolves.toBe('Trimmed')
    expect(fake.only().body).toEqual({ versionNotes: '  Trimmed  ' })
  })

  it('reads whether an engine can be played offline, true when the answer leaves it out (spec 023, D3)', async () => {
    const { content } = setup({ 'GET /api/engines': { json: [{ ...fx.engineJson, cacheable: false }, { ...fx.engineJson, slug: 'old', cacheable: undefined }] } })
    const engines = await content.engines()
    expect(engines.map((e) => e.cacheable)).toEqual([false, true])
  })

  it('sets cacheable with PATCH /api/engines/{slug}, sending only that field (spec 023, FR-009)', async () => {
    const { fake, content } = setup({ 'PATCH /api/engines/wordgarden': { json: { ...fx.engineJson, cacheable: false } } })
    await expect(content.setCacheable('wordgarden', false)).resolves.toBe(false)
    expect(fake.only().body).toEqual({ cacheable: false })
  })

  it('deletes a version with DELETE /api/content-items/{id} and no query (spec 023, FR-013)', async () => {
    const { fake, content } = setup({ [`DELETE /api/content-items/${id}`]: { status: 204 } })
    await expect(content.deleteVersion(id)).resolves.toEqual({ kind: 'deleted' })
    expect(fake.only()).toMatchObject({ method: 'DELETE', query: {}, body: undefined })
  })

  it('deletes a live version with ?force=true and passes on the "publish again" message (spec 023, FR-014)', async () => {
    const message = 'Version 3 was deleted, but the live revision still uses it. Publish again so app users stop using it.'
    const { fake, content } = setup({
      [`DELETE /api/content-items/${id}`]: { json: { item: fx.contentItemJson, publicFilesKept: true, message } },
    })
    await expect(content.deleteVersion(id, { force: true })).resolves.toEqual({ kind: 'deleted-live', message })
    expect(fake.only().query).toEqual({ force: 'true' })
  })

  it('treats a forced delete answered 204 as a plain delete (the version was not live)', async () => {
    const { content } = setup({ [`DELETE /api/content-items/${id}`]: { status: 204 } })
    await expect(content.deleteVersion(id, { force: true })).resolves.toEqual({ kind: 'deleted' })
  })

  it('keeps the code and details of a VERSION_IS_LIVE refusal (spec 023, FR-014)', async () => {
    const { content } = setup({
      [`DELETE /api/content-items/${id}`]: {
        status: 409,
        json: { error: { code: 'VERSION_IS_LIVE', message: 'Version 3 is used by the live revision 7.', details: { liveRevision: 7 } } },
      },
    })
    await expect(content.deleteVersion(id)).rejects.toMatchObject({ status: 409, code: 'VERSION_IS_LIVE', details: { liveRevision: 7 } })
  })

  it('gives the icon address of an item, under the API base URL (US4 scenario 3)', () => {
    const fake = fakeFetch()
    const content = httpContent(createTransport({ baseUrl: 'https://api.test', fetch: fake.fetch }), 'https://api.test', fake.fetch)
    expect(content.iconUrl(id)).toBe(`https://api.test/api/content-items/${id}/icon`)
    expect(content.iconUrl('a/b')).toBe('https://api.test/api/content-items/a%2Fb/icon')
    expect(fake.calls).toHaveLength(0)
  })

  describe('previews (US4 scenario 4)', () => {
    const previewJson = {
      token: 'A'.repeat(43),
      title: 'Word Garden — sw',
      engineTitle: 'Word Garden',
      bookSlug: null,
      langCode: 'sw',
      // The API still sends the old channel until #45; the client does not read it (spec 044).
      channel: 'development',
      orientation: 'landscape',
      entryQuery: '?cr_lang=sw',
      entryUrl: `/api/previews/${'A'.repeat(43)}/?cr_lang=sw`,
      expiresAt: fx.T,
      zips: [{ name: 'core.zip', size: 10 }],
    }
    const entryPath = `/api/previews/${'A'.repeat(43)}/`

    it('creates a preview with POST /api/content-items/{id}/previews and checks its entry without the cookie', async () => {
      const fake = fakeFetch({
        [`POST /api/content-items/${id}/previews`]: { status: 201, json: previewJson },
        [`GET ${entryPath}`]: { text: '<!doctype html><title>game</title>' },
      })
      const content = httpContent(createTransport({ baseUrl: 'https://api.test', fetch: fake.fetch }), 'https://api.test', fake.fetch)
      await expect(content.previewInfo(id)).resolves.toEqual({
        title: 'Word Garden — sw',
        orientation: 'landscape',
        entryUrl: `https://api.test/api/previews/${'A'.repeat(43)}/?cr_lang=sw`,
      })
      const [create, check] = fake.calls
      expect(create).toMatchObject({ method: 'POST', credentials: 'include', body: undefined })
      expect(check).toMatchObject({ method: 'GET', path: entryPath, query: { cr_lang: 'sw' }, credentials: 'omit' })
    })

    it('makes a new preview each time, so an expired one is replaced by reopening', async () => {
      const fake = fakeFetch({
        [`POST /api/content-items/${id}/previews`]: { status: 201, json: previewJson },
        [`GET ${entryPath}`]: { text: 'ok' },
      })
      const content = httpContent(createTransport({ baseUrl: '', fetch: fake.fetch }), '', fake.fetch)
      await content.previewInfo(id)
      await content.previewInfo(id)
      expect(fake.calls.filter((c) => c.method === 'POST')).toHaveLength(2)
    })

    it('reports an entry that fails its check, with the server message', async () => {
      const fake = fakeFetch({
        [`POST /api/content-items/${id}/previews`]: { status: 201, json: previewJson },
        [`GET ${entryPath}`]: { status: 409, json: fx.errorJson('CONFLICT', 'The engine package has no index.html') },
      })
      const content = httpContent(createTransport({ baseUrl: '', fetch: fake.fetch }), '', fake.fetch)
      await expect(content.previewInfo(id)).rejects.toEqual(
        new ApiError('Preview entry failed (HTTP 409): The engine package has no index.html', 409),
      )
    })

    it('reports an entry that does not answer as a NetworkError', async () => {
      const fake = fakeFetch({
        [`POST /api/content-items/${id}/previews`]: { status: 201, json: previewJson },
        [`GET ${entryPath}`]: { reject: new TypeError('Failed to fetch') },
      })
      const content = httpContent(createTransport({ baseUrl: '', fetch: fake.fetch }), '', fake.fetch)
      await expect(content.previewInfo(id)).rejects.toBeInstanceOf(NetworkError)
    })

    it('passes a refused preview on (not a language pack)', async () => {
      const { content } = setup({
        [`POST /api/content-items/${id}/previews`]: { status: 400, json: fx.errorJson('BAD_REQUEST', 'Only language packs can be previewed') },
      })
      await expect(content.previewInfo(id)).rejects.toEqual(new ApiError('Only language packs can be previewed', 400))
    })
  })

  it('creates a draft preview of a language\'s game, with or without a chosen document, and checks its entry (Git Issue 57)', async () => {
    const entryPath = `/api/previews/${'A'.repeat(43)}/`
    const content = { id: 'c1', name: 'Levels' }
    const draftJson = {
      token: 'A'.repeat(43),
      title: 'The Fox — Swahili',
      engineTitle: 'Word Garden',
      bookSlug: 'the-fox',
      langCode: 'sw',
      orientation: 'landscape',
      entryQuery: '?cr_lang=sw',
      entryUrl: `${entryPath}?cr_lang=sw`,
      expiresAt: fx.T,
      zips: [{ name: 'core', size: 10 }],
      content,
      contents: [content],
    }
    const fake = fakeFetch({
      'POST /api/languages/sw/apps/word-garden%3Athe-fox/previews': { status: 201, json: draftJson },
      [`GET ${entryPath}`]: { text: '<!doctype html>' },
    })
    const api = httpContent(createTransport({ baseUrl: 'https://api.test', fetch: fake.fetch }), 'https://api.test', fake.fetch)
    await expect(api.draftPreviewInfo('sw', 'word-garden:the-fox')).resolves.toEqual({
      title: 'The Fox — Swahili',
      orientation: 'landscape',
      entryUrl: `https://api.test${entryPath}?cr_lang=sw`,
      content,
      contents: [content],
    })
    await api.draftPreviewInfo('sw', 'word-garden:the-fox', 'c1')
    expect(fake.calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([{}, { contentId: 'c1' }])
    expect(fake.calls.filter((c) => c.method === 'GET').map((c) => c.credentials)).toEqual(['omit', 'omit'])
  })

  it('encodes path segments', async () => {
    const { fake, content } = setup({})
    await content.setOrientation('a/b', 'portrait').catch(() => undefined)
    expect(fake.only().url).toBe('/api/engines/a%2Fb')
  })
})

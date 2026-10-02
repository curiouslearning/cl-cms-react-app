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
const ref = { id, kind: 'lang', engineSlug: 'wordgarden', bookSlug: null, langCode: 'sw', version: 3 }

describe('HTTP content (US2)', () => {
  it('lists the inventory from GET /api/content-items', async () => {
    const { fake, content } = setup({ 'GET /api/content-items': { json: [fx.contentItemJson] } })
    await expect(content.inventory()).resolves.toEqual([expect.objectContaining({ id, hasIcon: true, status: 'development' })])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/content-items', query: {} })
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

  it('promotes with POST /api/content-items/{id}/promotion, ignoring the answer', async () => {
    const { fake, content } = setup({
      [`POST /api/content-items/${id}/promotion`]: { json: { item: fx.contentItemJson, replaced: null } },
    })
    await expect(content.promote(id)).resolves.toBeUndefined()
    expect(fake.only()).toMatchObject({ method: 'POST', body: undefined })
  })

  it('previews a demotion with ?dryRun=true and demotes without it, returning the cascade', async () => {
    const cascade = { dryRun: false, item: fx.contentItemJson, cascaded: [fx.contentItemJson] }
    const { fake, content } = setup({ [`POST /api/content-items/${id}/demotion`]: { json: cascade } })
    await expect(content.previewDemote(id)).resolves.toEqual([ref])
    await expect(content.demote(id)).resolves.toEqual([ref])
    expect(fake.calls.map((c) => c.query)).toEqual([{ dryRun: 'true' }, {}])
  })

  it('passes a 409 on (demoting an item not in production)', async () => {
    const { content } = setup({
      [`POST /api/content-items/${id}/demotion`]: { status: 409, json: fx.errorJson('CONFLICT', 'Item is not in production') },
    })
    await expect(content.demote(id)).rejects.toEqual(new ApiError('Item is not in production', 409))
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
        channel: 'development',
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

  it('encodes path segments', async () => {
    const { fake, content } = setup({})
    await content.setOrientation('a/b', 'portrait').catch(() => undefined)
    expect(fake.only().url).toBe('/api/engines/a%2Fb')
  })
})

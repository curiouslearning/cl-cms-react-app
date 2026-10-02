import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import type { CmsApi } from '../CmsApi'
import type { ManifestDraft } from '../types'
import { NotImplementedError } from '../errors'
import { createHttpApi, UNLOADABLE_ICON } from './createHttpApi'

const draft: ManifestDraft = {
  type: 'other',
  name: 'Pilot',
  langCode: null,
  displayName: '',
  displayNameNative: '',
  description: '',
  enabled: true,
  entries: [],
}
const text = { displayName: 'X', displayNameNative: '', description: '' }

/** Every CmsApi member with the request it must send (method and path, as in contracts/http-mapping.md). */
const REQUESTS: readonly (readonly [string, string, (api: CmsApi) => Promise<unknown>])[] = [
  ['session.getSession', 'GET /api/me', (a) => a.session.getSession()],
  ['session.signOut', 'DELETE /api/session', (a) => a.session.signOut()],
  ['languages.list', 'GET /api/languages', (a) => a.languages.list()],
  ['languages.listWithCounts', 'GET /api/languages', (a) => a.languages.listWithCounts()],
  ['languages.create', 'POST /api/languages', (a) => a.languages.create({ code: 'yo', ...text })],
  ['languages.update', 'PATCH /api/languages/yo', (a) => a.languages.update('yo', text)],
  ['languages.remove', 'DELETE /api/languages/yo', (a) => a.languages.remove('yo')],
  ['content.inventory', 'GET /api/content-items', (a) => a.content.inventory()],
  ['content.engines', 'GET /api/engines', (a) => a.content.engines()],
  ['content.setOrientation', 'PATCH /api/engines/wg', (a) => a.content.setOrientation('wg', 'auto')],
  ['content.updateNotes', 'PATCH /api/content-items/i1', (a) => a.content.updateNotes('i1', 'n')],
  ['content.promote', 'POST /api/content-items/i1/promotion', (a) => a.content.promote('i1')],
  ['content.previewDemote', 'POST /api/content-items/i1/demotion', (a) => a.content.previewDemote('i1')],
  ['content.demote', 'POST /api/content-items/i1/demotion', (a) => a.content.demote('i1')],
  ['slugs.engines', 'GET /api/engine-slugs', (a) => a.slugs.engines()],
  ['slugs.cores', 'GET /api/core-slugs', (a) => a.slugs.cores()],
  ['slugs.reserveEngine', 'POST /api/engine-slugs', (a) => a.slugs.reserveEngine('wg')],
  ['slugs.reserveCore', 'POST /api/core-slugs', (a) => a.slugs.reserveCore('sb', 'lion')],
  ['manifests.list', 'GET /api/manifests', (a) => a.manifests.list()],
  ['manifests.get', 'GET /api/manifests/m1', (a) => a.manifests.get('m1')],
  ['manifests.create', 'POST /api/manifests', (a) => a.manifests.create(draft)],
  ['manifests.update', 'PATCH /api/manifests/m1', (a) => a.manifests.update('m1', draft)],
  ['manifests.remove', 'DELETE /api/manifests/m1', (a) => a.manifests.remove('m1')],
  ['manifests.validate', 'POST /api/manifests/validation', (a) => a.manifests.validate([])],
  ['publish.status', 'GET /api/publishing', (a) => a.publish.status()],
  ['publish.changes', 'GET /api/publishing/changes', (a) => a.publish.changes()],
  ['publish.rebuild', 'POST /api/publishing/rebuild-requests', (a) => a.publish.rebuild()],
  ['publish.publish', 'POST /api/publishing/publish-requests', (a) => a.publish.publish()],
  ['tokens.listOwn', 'GET /api/mcp-tokens', (a) => a.tokens.listOwn()],
  ['tokens.listAll', 'GET /api/mcp-tokens', (a) => a.tokens.listAll()],
  ['tokens.create', 'POST /api/mcp-tokens', (a) => a.tokens.create({ name: 't', permission: 'upload' })],
  ['tokens.removeOwn', 'DELETE /api/mcp-tokens/t1', (a) => a.tokens.removeOwn('t1')],
  ['tokens.removeAny', 'DELETE /api/mcp-tokens/t1', (a) => a.tokens.removeAny('t1')],
  ['users.list', 'GET /api/users', (a) => a.users.list()],
  ['users.add', 'POST /api/users', (a) => a.users.add({ email: 'n@x.org', note: '', role: 'user' })],
  ['users.update', 'PATCH /api/users/n%40x.org', (a) => a.users.update('n@x.org', { role: 'admin' })],
  ['users.remove', 'DELETE /api/users/n%40x.org', (a) => a.users.remove('n@x.org')],
]

/** Members that send no request of their own. */
const SYNCHRONOUS = ['session.signIn', 'manifests.publicUrl'] as const

const STUBS = [
  'content.iconUrl',
  'content.previewInfo',
  'uploads.uploadEngine',
  'uploads.uploadCore',
  'uploads.uploadLanguagePack',
] as const

function memberNames(api: CmsApi): string[] {
  return Object.entries(api).flatMap(([namespace, members]: [string, object]) =>
    Object.keys(members).map((member) => `${namespace}.${member}`),
  )
}

describe('createHttpApi (FR-001, SC-001)', () => {
  it('covers all 44 CmsApi members: 39 supported (37 requests + 2 synchronous) and 5 stubs', () => {
    const names = memberNames(createHttpApi({ baseUrl: '', fetch: fakeFetch().fetch }))
    expect(names).toHaveLength(44)
    const listed = [...new Set([...REQUESTS.map(([name]) => name), ...SYNCHRONOUS, ...STUBS])]
    expect([...listed].sort()).toEqual([...names].sort())
    expect(REQUESTS).toHaveLength(37)
  })

  it.each(REQUESTS)('%s sends %s with credentials', async (_, route, call) => {
    const fake = fakeFetch()
    // Every answer is the fake 404; only the request matters here (each namespace spec checks the answers).
    await call(createHttpApi({ baseUrl: 'https://api.test', fetch: fake.fetch })).catch(() => undefined)
    const sent = fake.only()
    expect(`${sent.method} ${new URL(sent.url).pathname}`).toBe(route)
    expect(sent.credentials).toBe('include')
    expect(sent.url.startsWith('https://api.test/')).toBe(true)
  })

  it('serves the synchronous members without a request', async () => {
    const fake = fakeFetch({ 'GET /api/manifests': { json: [fx.manifestSummaryJson] } })
    const api = createHttpApi({ baseUrl: '', fetch: fake.fetch })
    expect(api.session.signIn.kind).toBe('redirect')
    await api.manifests.list()
    expect(api.manifests.publicUrl(fx.manifestSummaryJson.id)).toBe(fx.manifestSummaryJson.publicUrl)
    expect(fake.calls).toHaveLength(1)
  })
})

describe('createHttpApi: operations the API does not offer yet (US4, FR-008)', () => {
  const file = new File(['zip'], 'pack.zip', { type: 'application/zip' })

  it.each<[string, (api: CmsApi) => Promise<unknown>]>([
    ['uploads.uploadEngine', (a) => a.uploads.uploadEngine({ engineSlug: 'wg', file, versionNotes: '', meta: null })],
    ['uploads.uploadCore', (a) => a.uploads.uploadCore({ engineSlug: 'sb', bookSlug: 'b', bookTitle: 'B', versionNotes: '', file })],
    [
      'uploads.uploadLanguagePack',
      (a) => a.uploads.uploadLanguagePack({ engineSlug: 'wg', langCode: 'sw', bookSlug: null, versionNotes: '', file, icon: null }),
    ],
    ['content.previewInfo', (a) => a.content.previewInfo('i1')],
  ])('%s says it is not implemented yet, without a request', async (operation, call) => {
    const fake = fakeFetch()
    await expect(call(createHttpApi({ baseUrl: '', fetch: fake.fetch }))).rejects.toEqual(new NotImplementedError(operation))
    expect(fake.calls).toHaveLength(0)
  })

  it('gives icons an address that cannot load, so the play glyph shows', () => {
    const api = createHttpApi({ baseUrl: 'https://api.test', fetch: fakeFetch().fetch })
    expect(api.content.iconUrl('i1')).toBe(UNLOADABLE_ICON)
    expect(UNLOADABLE_ICON).toBe('data:image/gif;base64,')
  })
})


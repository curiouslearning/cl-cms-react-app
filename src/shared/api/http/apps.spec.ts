import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import type { Definition } from '../types'
import { httpAppContents, httpApps } from './apps'
import { createTransport } from './transport'

const A = fx.appJson.id
const C = fx.contentSummaryJson.id
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  const transport = createTransport({ baseUrl, fetch: fake.fetch })
  return { fake, apps: httpApps(transport), contents: httpAppContents(transport) }
}
// The client drops the audit fields it doesn't use.
const app = {
  id: A,
  name: fx.appJson.name,
  url: fx.appJson.url,
  schema: fx.appSchemaJson,
  schemaVersion: '1.0.0',
  createdAt: fx.T,
  updatedAt: fx.T,
  schemaRevision: 1,
  latestSchemaRevision: 1,
  schemaStatus: 'current',
  schemaProblems: [],
  engineSlug: null,
}
const summary = {
  id: C,
  appId: A,
  name: fx.contentSummaryJson.name,
  langCode: 'en',
  schemaVersion: '1.0.0',
  publicUrl: fx.contentSummaryJson.publicUrl,
  createdAt: fx.T,
  updatedAt: fx.T,
  schemaRevision: 1,
  versions: fx.contentSummaryJson.versions,
  schemaOutdated: false,
  referencesOutdated: false,
  previousReleaseEdit: false,
  publicStatus: 'served',
  drafts: [],
  proposed: false,
}
const content = { ...summary, data: fx.appContentJson.data, version: fx.contentVersionSummaryJson, resolvedAt: null, outdatedReferences: [] }

describe('HTTP apps (spec 008, contract v2 §2)', () => {
  it('lists with GET /api/apps', async () => {
    const { fake, apps } = setup({ 'GET /api/apps': { json: [fx.appSummaryJson] } })
    await expect(apps.list()).resolves.toEqual([fx.appSummaryJson])
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/apps' })
  })

  it('reads one app, with its schema, with GET /api/apps/{id}', async () => {
    const { apps } = setup({ [`GET /api/apps/${A}`]: { json: fx.appJson } })
    await expect(apps.get(A)).resolves.toEqual(app)
  })

  it('creates with POST /api/apps {name, url, definition}, passing 409 and 422 on (contract v5 §8.2)', async () => {
    const { fake, apps } = setup({
      'POST /api/apps': [
        { status: 201, json: fx.appJson },
        { status: 409, json: fx.errorJson('CONFLICT', 'An app named "Feed The Monster" already exists') },
        { status: 422, json: fx.errorJson('SCHEMA_DEFINITION_INVALID', 'Invalid', { errors: [], warnings: [], versionSuggestion: fx.versionSuggestionJson }) },
      ],
    })
    // The fixture is a valid definition document (contract §2).
    const input = { name: 'Feed The Monster', url: 'http://localhost:5720/', definition: fx.definitionJson as Definition }
    await expect(apps.create(input)).resolves.toEqual(app)
    expect(fake.calls[0]?.body).toEqual({ name: 'Feed The Monster', url: 'http://localhost:5720/', definition: fx.definitionJson })
    await expect(apps.create(input)).rejects.toEqual(new ApiError('An app named "Feed The Monster" already exists', 409))
    await expect(apps.create(input)).rejects.toMatchObject({ status: 422, code: 'SCHEMA_DEFINITION_INVALID' })
  })

  it('creates an app without a schema with POST /api/apps {name, url} (contract v5.1 change 16)', async () => {
    const problem = { code: 'SCHEMA_MISSING', severity: 'error', message: 'The app has no schema yet' }
    const json = { ...fx.appJson, schema: {}, schemaVersion: '', schemaRevision: null, latestSchemaRevision: null, schemaStatus: 'needs-import', schemaProblems: [problem] }
    const { fake, apps } = setup({ 'POST /api/apps': { status: 201, json } })
    await expect(apps.create({ name: 'Blank', url: 'https://blank.example.org/' })).resolves.toMatchObject({
      schemaVersion: '',
      schemaRevision: null,
      schemaStatus: 'needs-import',
      schemaProblems: [problem],
    })
    expect(fake.calls[0]?.body).toEqual({ name: 'Blank', url: 'https://blank.example.org/' })
  })

  it('reads the active and latest revisions, the status and the needs-import problems (contract v5 §8.2)', async () => {
    const problem = { code: 'DEFINITION_CYCLE', severity: 'error', message: 'Cycle', at: '/definitions/node' }
    const { apps } = setup({
      [`GET /api/apps/${A}`]: {
        json: { ...fx.appJson, schemaRevision: null, latestSchemaRevision: null, schemaStatus: 'needs-import', schemaProblems: [problem] },
      },
      'GET /api/apps': { json: [{ ...fx.appSummaryJson, schemaRevision: 1, latestSchemaRevision: 2 }] },
    })
    await expect(apps.get(A)).resolves.toMatchObject({ schemaRevision: null, latestSchemaRevision: null, schemaStatus: 'needs-import', schemaProblems: [problem] })
    await expect(apps.list()).resolves.toMatchObject([{ schemaRevision: 1, latestSchemaRevision: 2, schemaStatus: 'current' }])
  })

  it('patches only the fields given with PATCH /api/apps/{id}', async () => {
    const { fake, apps } = setup({ [`PATCH /api/apps/${A}`]: { json: fx.appJson } })
    await apps.update(A, { url: 'https://x.org/' })
    await apps.update(A, { name: 'N' })
    expect(fake.calls.map((c) => c.body)).toEqual([{ url: 'https://x.org/' }, { name: 'N' }])
  })

  it('links, moves and unlinks the engine with PATCH /api/apps/{id} {engineSlug}, sending nothing else (spec 053)', async () => {
    const { fake, apps } = setup({
      [`PATCH /api/apps/${A}`]: [
        { json: { ...fx.appJson, engineSlug: 'ftm' } },
        { json: fx.appJson },
        { status: 409, json: fx.errorJson('ENGINE_ALREADY_LINKED', 'The engine "ftm" is already linked to the app "Other"', { engineSlug: 'ftm', appId: 'x', appName: 'Other' }) },
      ],
    })
    await expect(apps.update(A, { engineSlug: 'ftm' })).resolves.toMatchObject({ engineSlug: 'ftm' })
    await expect(apps.update(A, { engineSlug: null })).resolves.toMatchObject({ engineSlug: null })
    await expect(apps.update(A, { engineSlug: 'ftm' })).rejects.toMatchObject({ status: 409, code: 'ENGINE_ALREADY_LINKED' })
    expect(fake.calls.map((c) => c.body)).toEqual([{ engineSlug: 'ftm' }, { engineSlug: null }, { engineSlug: 'ftm' }])
  })

  it('reads the engine link of every app, and an answer without it as not linked (spec 053)', async () => {
    const { apps } = setup({
      'GET /api/apps': { json: [{ ...fx.appSummaryJson, engineSlug: 'ftm' }] },
      // An API from before spec 040 sends no `engineSlug`.
      [`GET /api/apps/${A}`]: { json: Object.fromEntries(Object.entries(fx.appJson).filter(([key]) => key !== 'engineSlug')) },
    })
    await expect(apps.list()).resolves.toMatchObject([{ engineSlug: 'ftm' }])
    await expect(apps.get(A)).resolves.toMatchObject({ engineSlug: null })
  })

  it('deletes with DELETE /api/apps/{id} (204), passing 409 on', async () => {
    const { apps } = setup({
      [`DELETE /api/apps/${A}`]: [{ status: 204 }, { status: 409, json: fx.errorJson('CONFLICT', 'App has contents') }],
    })
    await expect(apps.remove(A)).resolves.toBeUndefined()
    await expect(apps.remove(A)).rejects.toMatchObject({ status: 409, message: 'App has contents' })
  })

  it('reports an app answer without a schema object as an unexpected answer', async () => {
    const { apps } = setup({ [`GET /api/apps/${A}`]: { json: { ...fx.appJson, schema: 'x' } } })
    await expect(apps.get(A)).rejects.toThrow('$.schema: expected a JSON object')
  })
})

describe('HTTP app contents (spec 008, contract §2)', () => {
  it('lists with GET /api/apps/{id}/contents, with ?lang= only when filtering', async () => {
    const { fake, contents } = setup({ [`GET /api/apps/${A}/contents`]: { json: [fx.contentSummaryJson] } })
    await expect(contents.list(A)).resolves.toEqual([summary])
    await contents.list(A, 'sw')
    expect(fake.calls.map((c) => c.query)).toEqual([{}, { lang: 'sw' }])
  })

  it('lists the proposed documents too with ?proposed=true (Git Issue 120)', async () => {
    const { fake, contents } = setup({ [`GET /api/apps/${A}/contents`]: { json: [fx.proposedContentJson] } })
    await expect(contents.list(A, undefined, { proposed: true })).resolves.toMatchObject([{ proposed: true, versions: [] }])
    await contents.list(A, 'sw', { proposed: true })
    await contents.list(A, 'sw', { proposed: false })
    expect(fake.calls.map((c) => c.query)).toEqual([{ proposed: 'true' }, { lang: 'sw', proposed: 'true' }, { lang: 'sw' }])
  })

  it('reads one content, with its document, with GET /api/apps/{id}/contents/{contentId}', async () => {
    const { contents } = setup({ [`GET /api/apps/${A}/contents/${C}`]: { json: fx.appContentJson } })
    await expect(contents.get(A, C)).resolves.toEqual(content)
  })

  it('reports a content answer without a document as an unexpected answer', async () => {
    const { contents } = setup({ [`GET /api/apps/${A}/contents/${C}`]: { json: fx.contentSummaryJson } })
    await expect(contents.get(A, C)).rejects.toThrow('$.data: expected a JSON value')
  })

  it('creates with POST /api/apps/{id}/contents {name, langCode, data}', async () => {
    const { fake, contents } = setup({ [`POST /api/apps/${A}/contents`]: { status: 201, json: fx.appContentJson } })
    const input = { name: 'English – starter levels', langCode: 'en', data: { title: 'x' } }
    await expect(contents.create(A, input)).resolves.toEqual(content)
    expect(fake.only().body).toEqual(input)
  })

  it('passes a 422 on with the server’s message and its problems', async () => {
    const { contents } = setup({ [`POST /api/apps/${A}/contents`]: { status: 422, json: fx.contentInvalidJson } })
    const error: unknown = await contents.create(A, { name: 'X', langCode: 'en', data: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 422,
      message: 'Content does not match the app schema (2 problems)',
      issues: [
        { path: '/', message: "must have required property 'title'" },
        { path: '/Levels/0/LevelMeta', message: 'must be object' },
      ],
    })
  })

  it('patches only the fields given with PATCH /api/apps/{id}/contents/{contentId}', async () => {
    const { fake, contents } = setup({ [`PATCH /api/apps/${A}/contents/${C}`]: { json: fx.appContentJson } })
    await contents.update(A, C, { name: 'N', langCode: 'sw', data: { title: 'y' } })
    await contents.update(A, C, { name: 'M' })
    expect(fake.calls.map((c) => c.body)).toEqual([{ name: 'N', langCode: 'sw', data: { title: 'y' } }, { name: 'M' }])
  })

  it('deletes with DELETE /api/apps/{id}/contents/{contentId}', async () => {
    const { fake, contents } = setup({ [`DELETE /api/apps/${A}/contents/${C}`]: { status: 204 } })
    await contents.remove(A, C)
    expect(fake.only().method).toBe('DELETE')
  })

  it('reads the live version for a schema revision with ?schemaRevision=, and sends the target revision on writes (spec 013)', async () => {
    const { fake, contents } = setup({
      [`GET /api/apps/${A}/contents/${C}`]: { json: fx.appContentJson },
      [`POST /api/apps/${A}/contents`]: { status: 201, json: fx.appContentJson },
      [`PATCH /api/apps/${A}/contents/${C}`]: { json: fx.appContentJson },
    })
    await contents.get(A, C, { schemaRevision: 2 })
    await contents.create(A, { name: 'X', langCode: 'en', data: {}, schemaRevision: 2 })
    await contents.update(A, C, { data: { a: 1 }, schemaRevision: 2, basedOnVersionId: 'v1' })
    expect(fake.calls[0]?.query).toEqual({ schemaRevision: '2' })
    expect(fake.calls[1]?.body).toEqual({ name: 'X', langCode: 'en', data: {}, schemaRevision: 2 })
    expect(fake.calls[2]?.body).toEqual({ data: { a: 1 }, schemaRevision: 2, basedOnVersionId: 'v1' })
  })

  it('lists, reads and prepares content versions, and re-resolves one revision (spec 013, contract v5 §8.3)', async () => {
    const version = { ...fx.contentVersionSummaryJson, data: { a: 1 }, referencesOutdated: true, outdatedReferences: [{ path: '/a', type: 'sound', id: 'x', reason: 'missing' }] }
    const prepared = { schemaRevision: 2, schemaVersion: '3.0.0', basedOnVersionId: 'v1', data: { a: 1 }, ok: false, issues: [{ path: '/a', message: 'not found', code: 'REFERENCE_NOT_FOUND' }] }
    const base = `/api/apps/${A}/contents/${C}`
    const { fake, contents } = setup({
      [`GET ${base}/versions`]: { json: [fx.contentVersionSummaryJson] },
      [`GET ${base}/versions/v%201`]: { json: version },
      [`POST ${base}/versions/prepare`]: { json: prepared },
      [`POST ${base}/resolve`]: { json: fx.appContentJson },
    })
    await expect(contents.versions(A, C)).resolves.toEqual([fx.contentVersionSummaryJson])
    await expect(contents.version(A, C, 'v 1')).resolves.toEqual(version)
    await expect(contents.prepare(A, C, { schemaRevision: 2, fromVersionId: 'v1' })).resolves.toEqual(prepared)
    await contents.resolve(A, C)
    await contents.resolve(A, C, { schemaRevision: 2 })
    expect(fake.calls.slice(2).map((c) => c.body)).toEqual([{ schemaRevision: 2, fromVersionId: 'v1' }, {}, { schemaRevision: 2 }])
  })

  it('asks for a language version with POST …/language-version, sending only the fields given (Git Issue 55)', async () => {
    const base = `/api/apps/${A}/contents/${C}`
    const { fake, contents } = setup({ [`POST ${base}/language-version`]: { json: fx.languageVersionResultJson } })
    await expect(contents.createLanguageVersion(A, C, { langCode: 'sw' })).resolves.toEqual(fx.languageVersionResultJson)
    await contents.createLanguageVersion(A, C, { langCode: 'sw', name: 'Swahili', schemaRevision: 2, dryRun: true })
    // Git Issue 170: the target item chosen for a source item.
    const choices = [{ type: 'word' as const, sourceId: 's', targetId: 't' }]
    await contents.createLanguageVersion(A, C, { langCode: 'sw', choices })
    expect(fake.calls.map((c) => [c.method, c.body])).toEqual([
      ['POST', { langCode: 'sw' }],
      ['POST', { langCode: 'sw', name: 'Swahili', schemaRevision: 2, dryRun: true }],
      ['POST', { langCode: 'sw', choices }],
    ])
  })

  it('reads the pending draft with ?draft=true, and accepts or discards one with POST …/versions/{id}/accept|discard and no body (Git Issue 120)', async () => {
    const base = `/api/apps/${A}/contents/${C}`
    const discarded = { ...fx.pendingDraftVersionJson, draftStatus: 'discarded', reviewedBy: 'editor@curiouslearning.org', reviewedAt: fx.T }
    const { fake, contents } = setup({
      [`GET ${base}`]: { json: { ...fx.appContentJson, version: fx.pendingDraftVersionJson } },
      [`POST ${base}/versions/d%201/accept`]: { json: fx.appContentJson },
      [`POST ${base}/versions/d%201/discard`]: { json: discarded },
    })
    await expect(contents.get(A, C, { draft: true })).resolves.toMatchObject({ version: { draftStatus: 'pending', live: false } })
    await contents.get(A, C, { schemaRevision: 2, draft: true })
    await expect(contents.acceptDraft(A, C, 'd 1')).resolves.toMatchObject({ id: C })
    await expect(contents.discardDraft(A, C, 'd 1')).resolves.toEqual(discarded)
    expect(fake.calls.map((c) => c.query)).toEqual([{ draft: 'true' }, { schemaRevision: '2', draft: 'true' }, {}, {}])
    expect(fake.calls.slice(2).map((c) => [c.method, c.body])).toEqual([
      ['POST', undefined],
      ['POST', undefined],
    ])
  })

  it('reads an outdated syllable or sentence reference (Git Issue 114)', async () => {
    const { contents } = setup({ [`GET /api/apps/${A}/contents/${C}`]: { json: fx.outdatedSentenceContentJson } })
    const read = await contents.get(A, C)
    expect(read.outdatedReferences).toEqual(fx.outdatedSentenceContentJson.outdatedReferences)
    expect(read.referencesOutdated).toBe(true)
  })

  it('encodes ids in paths', async () => {
    const { fake, contents } = setup({})
    await contents.get('a/b', 'c d').catch(() => undefined)
    expect(fake.only().url).toBe('/api/apps/a%2Fb/contents/c%20d')
  })

  it('reads each content’s publicUrl, which launches use (amended contract)', async () => {
    const { contents } = setup({ [`GET /api/apps/${A}/contents`]: { json: [fx.contentSummaryJson] } })
    const [listed] = await contents.list(A)
    expect(listed?.publicUrl).toBe(fx.contentSummaryJson.publicUrl)
  })
})

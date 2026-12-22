import { ApiError } from '../errors'
import { saveFailureOf } from '../schemaErrors'
import type { Definition, JsonObject } from '../types'
import { mockValidate } from './apps'
import { createMockApi } from './createMockApi'
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'
import ftmContentSchema from './fixtures/ftm-content-schema.json'
import { APP_SEED_IDS, unlinkedSeed } from './seed'
import { PREVIEW_SEED_IDS } from './seedApps'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const def = (schemaVersion: string): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields: [{ key: 'title', required: false, node: { type: 'string' } }] },
  definitions: {},
})

describe('mock apps (spec 008, contract §2)', () => {
  it('seeds Feed The Monster with the FTM schema 2.1.0 and one content', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect((await api.apps.list()).filter((a) => a.id === FTM)).toEqual([
      {
        id: FTM,
        name: 'Feed The Monster',
        url: 'http://localhost:5720/',
        schemaVersion: '2.1.0',
        contentCount: 1,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        schemaRevision: 1,
        latestSchemaRevision: 1,
        schemaStatus: 'current',
        engineSlug: 'feed-the-monster',
      },
    ])
    const app = await api.apps.get(FTM)
    // Spec 013: the app's schema is its active version's compiled authoring schema (the import of the FTM file).
    expect(app.schema).toEqual((await api.schemas.active(FTM)).compiled)
    expect(app.schema['x-schema-version']).toBe(ftmContentSchema['x-schema-version'])
    expect(app).toMatchObject({ schemaVersion: '2.1.0' })
  })

  it('lists apps by name', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.apps.create({ name: 'Alpha', url: 'https://a.example.org/', definition: def('1.0.0') })
    expect((await api.apps.list()).map((a) => a.name)).toEqual(['Alpha', 'Feed The Monster', 'FTM references preview', 'Word Garden (legacy)'])
  })

  it('creates an app with its definition as revision 1, active, trimming the name (spec 013, contract v5 §8.2)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const app = await api.apps.create({ name: '  Demo  ', url: 'https://demo.example.org/', definition: def('2.0.0') })
    expect(app).toMatchObject({ name: 'Demo', url: 'https://demo.example.org/', schemaVersion: '2.0.0', schemaRevision: 1, latestSchemaRevision: 1, schemaStatus: 'current' })
    expect(app.schema).toMatchObject({ 'x-schema-version': '2.0.0', type: 'object' })
    await expect(api.apps.get(app.id)).resolves.toEqual(app)
    await expect(api.schemas.active(app.id)).resolves.toMatchObject({ revision: 1, source: 'builder', active: true })
  })

  it('never loads a schema from the app URL when an app is created or edited (spec 013, US4)', async () => {
    const fetchSchema = jest.fn(() => {
      throw new Error('the app serves no content-schema.json')
    })
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema })
    const app = await api.apps.create({ name: 'Demo', url: 'https://demo.invalid/', definition: def('1.0.0') })
    await api.apps.update(app.id, { name: 'Demo 2', url: 'https://other.invalid/play/' })
    expect(fetchSchema).not.toHaveBeenCalled()
    await expect(api.apps.get(app.id)).resolves.toMatchObject({ name: 'Demo 2', schemaVersion: '1.0.0', schemaRevision: 1 })
  })

  it('creates an app without a schema from {name, url}: needs-import with SCHEMA_MISSING, nothing fetched (contract v5.1)', async () => {
    const fetchSchema = jest.fn(() => structuredClone(ftmContentSchema))
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema })
    const app = await api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    expect(app).toMatchObject({ schema: {}, schemaVersion: '', schemaRevision: null, latestSchemaRevision: null, schemaStatus: 'needs-import' })
    expect(app.schemaProblems.map((p) => [p.code, p.severity])).toEqual([['SCHEMA_MISSING', 'error']])
    expect(fetchSchema).not.toHaveBeenCalled()
    const refused = await api.appContents.create(app.id, { name: 'First', langCode: 'en', data: {} }).catch((e: unknown) => e)
    expect(refused).toMatchObject({ status: 422, code: 'SCHEMA_REVISION_UNKNOWN', details: { schemaRevision: null } })
    // A first version saved in the builder makes it current; contents can be written.
    await api.schemas.save(app.id, { definition: def('1.0.0'), baseRevision: null })
    await expect(api.apps.get(app.id)).resolves.toMatchObject({ schemaRevision: 1, schemaStatus: 'current', schemaProblems: [] })
    await expect(api.appContents.create(app.id, { name: 'First', langCode: 'en', data: {} })).resolves.toMatchObject({ schemaRevision: 1 })
  })

  it.each([
    ['an empty name', { name: '  ' }, 'name must be 1–100 characters'],
    ['a name over 100 characters', { name: 'x'.repeat(101) }, 'name must be 1–100 characters'],
    ['a relative URL', { url: '/play' }, 'url must be an absolute http or https URL'],
    ['a non-http URL', { url: 'ftp://x.org/' }, 'url must be an absolute http or https URL'],
    ['a URL with a username or password', { url: 'https://u:p@x.org/' }, 'url must not contain a username or password'],
  ])('refuses %s with 400', async (_, change, message) => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const input = { name: 'Demo', url: 'https://demo.example.org/', definition: def('1.0.0'), ...change }
    await expect(api.apps.create(input)).rejects.toEqual(new ApiError(message, 400))
  })

  it('refuses a definition with errors (422 SCHEMA_DEFINITION_INVALID) or a malformed one (400), creating nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const refused = await api.apps.create({ name: 'Demo', url: 'https://demo.example.org/', definition: def('one') }).catch((e: unknown) => e)
    expect(saveFailureOf(refused)).toMatchObject({ kind: 'definition-invalid', errors: [expect.objectContaining({ code: 'SCHEMA_VERSION_INVALID' })] })
    // A malformed request body, as a broken client could send it.
    const malformed = { ...def('1.0.0'), root: { type: 'nope' } } as unknown as Definition
    await expect(api.apps.create({ name: 'Demo', url: 'https://demo.example.org/', definition: malformed })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect((await api.apps.list()).map((a) => a.name)).not.toContain('Demo')
  })

  it('refuses a duplicate name with 409, on create and on rename', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const input = { name: 'Feed The Monster', url: 'https://x.org/', definition: def('1.0.0') }
    await expect(api.apps.create(input)).rejects.toMatchObject({ status: 409 })
    const other = await api.apps.create({ ...input, name: 'Other' })
    await expect(api.apps.update(other.id, { name: 'Feed The Monster' })).rejects.toMatchObject({ status: 409 })
    await expect(api.apps.update(FTM, { name: 'Feed The Monster' })).resolves.toMatchObject({ name: 'Feed The Monster' })
  })

  it('updates the name and URL only; the schema and its versions are untouched', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const before = await api.apps.get(FTM)
    const app = await api.apps.update(FTM, { url: 'https://ftm.example.org/?a=1' })
    expect(app).toMatchObject({ name: 'Feed The Monster', url: 'https://ftm.example.org/?a=1', schemaVersion: '2.1.0', schemaRevision: 1 })
    expect(app.schema).toEqual(before.schema)
    expect((await api.appContents.list(FTM))[0]?.schemaVersion).toBe('2.1.0')
  })

  it('refuses app writes from non-admins with 403, and lets every role read', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.apps.create({ name: 'X', url: 'https://x.org/', definition: def('1.0.0') })).rejects.toMatchObject({ status: 403 })
    await expect(api.apps.update(FTM, { name: 'X' })).rejects.toMatchObject({ status: 403 })
    await expect(api.apps.remove(FTM)).rejects.toMatchObject({ status: 403 })
    await expect(api.apps.get(FTM)).resolves.toMatchObject({ id: FTM })
  })

  it('answers 404 for an unknown app', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.apps.get('nope')).rejects.toMatchObject({ status: 404, message: 'App not found' })
    await expect(api.appContents.list('nope')).rejects.toMatchObject({ status: 404 })
  })

  it('refuses to delete an app with contents (409), and deletes one without', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.apps.remove(FTM)).rejects.toEqual(new ApiError('App "Feed The Monster" has 1 content and cannot be deleted', 409))
    await api.appContents.remove(FTM, STARTER)
    await api.apps.remove(FTM)
    expect((await api.apps.list()).map((a) => a.id)).not.toContain(FTM)
  })

  it('deletes an app whose only documents are proposed ones, and their drafts with it: a proposal never blocks (Git Issue 120)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const seeded = controls.db.contentDrafts.find((d) => d.id === PREVIEW_SEED_IDS.proposedDraft)
    if (!seeded) throw new Error('The seed changed')
    controls.db.contentDrafts.push({ ...seeded, id: '80000000-0000-4000-8000-0000000009f1', contentId: '50000000-0000-4000-8000-0000000009f2', appId: FTM })
    await api.appContents.remove(FTM, STARTER)
    await api.apps.remove(FTM)
    expect((await api.apps.list()).map((a) => a.id)).not.toContain(FTM)
    expect(controls.db.contentDrafts.filter((d) => d.appId === FTM)).toEqual([])
    // Another app's proposed document stays.
    expect(controls.db.contentDrafts.some((d) => d.id === PREVIEW_SEED_IDS.proposedDraft)).toBe(true)
  })
})

describe('mock app contents (spec 008, contract §2)', () => {
  it('seeds "English – starter levels" with the FTM English document cut to three levels', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect(await api.appContents.list(FTM)).toEqual([
      {
        id: STARTER,
        appId: FTM,
        name: 'English – starter levels',
        langCode: 'en',
        schemaVersion: '2.1.0',
        publicUrl: `${window.location.origin}/api/public/contents/${STARTER}`,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        // Spec 013: served from its version for the active revision 1.
        schemaRevision: 1,
        versions: [expect.objectContaining({ schemaRevision: 1, schemaVersion: '2.1.0', active: true, schemaOutdated: false, referencesOutdated: false })],
        schemaOutdated: false,
        referencesOutdated: false,
        previousReleaseEdit: false,
        publicStatus: 'served',
        // Git Issue 120: the AI client's pending draft the seed holds (found in the browser).
        drafts: [expect.objectContaining({ id: APP_SEED_IDS.ftmEnglishStarterDraft, schemaRevision: 1 })],
        proposed: false,
      },
    ])
    const content = await api.appContents.get(FTM, STARTER)
    expect(content.data).toEqual(ftmEnglishStarter)
    expect(ftmEnglishStarter.Levels).toHaveLength(3)
  })

  it('filters by language; an unknown language lists nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    expect(await api.appContents.list(FTM, 'en')).toHaveLength(1)
    expect(await api.appContents.list(FTM, 'sw')).toEqual([])
    expect(await api.appContents.list(FTM, 'xx')).toEqual([])
  })

  it('creates a valid content for editors, stamped with the app’s schema version', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const created = await api.appContents.create(FTM, { name: ' Swahili ', langCode: 'sw', data: ftmEnglishStarter })
    expect(created).toMatchObject({ appId: FTM, name: 'Swahili', langCode: 'sw', schemaVersion: '2.1.0', data: ftmEnglishStarter })
    expect((await api.appContents.list(FTM)).map((c) => c.name)).toEqual(['English – starter levels', 'Swahili'])
    expect((await api.apps.list())[0]?.contentCount).toBe(2)
  })

  it('answers 422 with the problems of an empty document', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const error: unknown = await api.appContents.create(FTM, { name: 'Empty', langCode: 'en', data: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    if (!(error instanceof ApiError)) return
    expect(error.status).toBe(422)
    expect(error.message).toBe("Content does not match the app schema 2.1.0 (8 problems)")
    expect(error.issues[0]).toEqual({ path: '/', message: "must have required property 'title'" })
    expect(error.issues).toHaveLength(8)
  })

  it('answers 422 for extra and wrongly typed top-level fields', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const data = { ...ftmEnglishStarter, RightToLeft: 'no', extra: 1 }
    await expect(api.appContents.create(FTM, { name: 'Bad', langCode: 'en', data })).rejects.toMatchObject({
      status: 422,
      issues: [
        { path: '/', message: 'must NOT have additional property "extra"' },
        { path: '/RightToLeft', message: 'must be boolean' },
      ],
    })
  })

  it.each([[[]], ['text'], [null], [3]])('refuses a document that is not a JSON object (%p) with 400', async (data) => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.appContents.create(FTM, { name: 'X', langCode: 'en', data })).rejects.toEqual(new ApiError('data must be a JSON object', 400))
  })

  it('refuses an unknown language (400), a bad name (400) and a duplicate name in the same language (409)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const valid = { name: 'English – starter levels', langCode: 'en', data: ftmEnglishStarter }
    await expect(api.appContents.create(FTM, { ...valid, langCode: 'xx' })).rejects.toEqual(new ApiError('Unknown language "xx"', 400))
    await expect(api.appContents.create(FTM, { ...valid, name: '' })).rejects.toMatchObject({ status: 400 })
    await expect(api.appContents.create(FTM, valid)).rejects.toMatchObject({ status: 409 })
    await expect(api.appContents.create(FTM, { ...valid, langCode: 'sw' })).resolves.toMatchObject({ langCode: 'sw' })
  })

  it('validates a new document against the active version, and renames without a new version (spec 013)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const renamed = await api.appContents.update(FTM, STARTER, { name: 'Renamed' })
    expect(renamed).toMatchObject({ name: 'Renamed', schemaVersion: '2.1.0' })
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(1)
    await expect(api.appContents.update(FTM, STARTER, { data: {} })).rejects.toMatchObject({ status: 422, code: 'CONTENT_INVALID' })
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(1)
  })

  it('refuses content writes from contributors with 403, and lets them read', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.appContents.create(FTM, { name: 'X', langCode: 'en', data: ftmEnglishStarter })).rejects.toMatchObject({ status: 403 })
    await expect(api.appContents.update(FTM, STARTER, { name: 'X' })).rejects.toMatchObject({ status: 403 })
    await expect(api.appContents.remove(FTM, STARTER)).rejects.toMatchObject({ status: 403 })
    await expect(api.appContents.get(FTM, STARTER)).resolves.toMatchObject({ id: STARTER })
  })

  it('deletes a content; an unknown content is 404', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await api.appContents.remove(FTM, STARTER)
    await expect(api.appContents.get(FTM, STARTER)).rejects.toMatchObject({ status: 404, message: 'Content not found' })
  })

  it('never shares documents with the caller', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const data = { ...ftmEnglishStarter }
    const created = await api.appContents.create(FTM, { name: 'Copy', langCode: 'sw', data })
    data.title = 'changed'
    expect(await api.appContents.get(FTM, created.id)).toMatchObject({ data: { title: ftmEnglishStarter.title } })
  })

  it('gives every content a publicUrl from the configured API base and the CMS’s origin, as the API does', async () => {
    const { api } = createMockApi({ signedInAs: 'user', apiBaseUrl: 'https://api.example.org' })
    expect((await api.appContents.get(FTM, STARTER)).publicUrl).toBe(`https://api.example.org/api/public/contents/${STARTER}`)
    const sameOrigin = createMockApi({ signedInAs: 'user' })
    const [listed] = await sameOrigin.api.appContents.list(FTM)
    expect(listed?.publicUrl).toBe(`${window.location.origin}/api/public/contents/${STARTER}`)
  })
})

describe('mock 422 like the API (cl-cms-express-api 010)', () => {
  it('lists at most 50 problems, the message giving the total and the schema version', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const extra = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`extra${String(i)}`, 1]))
    const error: unknown = await api.appContents
      .update(FTM, STARTER, { data: { ...ftmEnglishStarter, ...extra } })
      .catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 422, message: 'Content does not match the app schema 2.1.0 (60 problems)' })
    expect(error instanceof ApiError ? error.issues : []).toHaveLength(50)
  })
})

describe('mockValidate (research R8)', () => {
  it('passes the seeded document against the FTM schema', () => {
    expect(mockValidate(ftmContentSchema, ftmEnglishStarter)).toEqual([])
  })

  it('checks integer and number types', () => {
    const s: JsonObject = { type: 'object', 'x-schema-version': '1', properties: { a: { type: 'integer' }, b: { type: 'number' } } }
    expect(mockValidate(s, { a: 1.5, b: 'x' })).toEqual([
      { path: '/a', message: 'must be integer' },
      { path: '/b', message: 'must be number' },
    ])
    expect(mockValidate(s, { a: 2, b: 2.5 })).toEqual([])
  })
})

describe('mock apps: the engine link (spec 053; API spec 040)', () => {
  const linkedConflict = { status: 409, code: 'ENGINE_ALREADY_LINKED' }

  it('links, moves and unlinks an app, trimming the slug and changing nothing else', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const before = await api.apps.get(FTM)
    const versions = await api.schemas.versions(FTM)
    expect(before.engineSlug).toBeNull()
    await expect(api.apps.update(FTM, { engineSlug: ' feed-the-monster ' })).resolves.toMatchObject({ engineSlug: 'feed-the-monster', name: before.name, url: before.url })
    expect((await api.apps.list()).find((a) => a.id === FTM)?.engineSlug).toBe('feed-the-monster')
    // The same engine again is a no-op, not a conflict with itself.
    await expect(api.apps.update(FTM, { engineSlug: 'feed-the-monster' })).resolves.toMatchObject({ engineSlug: 'feed-the-monster' })
    await expect(api.apps.update(FTM, { engineSlug: 'sight-words' })).resolves.toMatchObject({ engineSlug: 'sight-words' })
    await expect(api.apps.update(FTM, { engineSlug: null })).resolves.toMatchObject({ engineSlug: null })
    // The schema versions stay with the app.
    expect(await api.schemas.versions(FTM)).toEqual(versions)
  })

  it('refuses an engine another app holds with 409 ENGINE_ALREADY_LINKED and its details, changing nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const other = await api.apps.create({ name: 'Other', url: 'https://other.example.org/' })
    await api.apps.update(other.id, { engineSlug: 'feed-the-monster' })
    const refused = api.apps.update(FTM, { name: 'Renamed', engineSlug: 'feed-the-monster' })
    await expect(refused).rejects.toMatchObject(linkedConflict)
    await expect(refused).rejects.toMatchObject({ details: { engineSlug: 'feed-the-monster', appId: other.id, appName: 'Other' } })
    expect(await api.apps.get(FTM)).toMatchObject({ name: 'Feed The Monster', engineSlug: null })
  })

  it('refuses an unknown or empty engine with 400 VALIDATION_ERROR at engineSlug, changing nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const unknown = api.apps.update(FTM, { engineSlug: 'nope' })
    await expect(unknown).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Unknown engine "nope"' })
    await expect(unknown).rejects.toMatchObject({ details: [{ path: ['engineSlug'], message: 'Unknown engine "nope"' }] })
    await expect(api.apps.update(FTM, { engineSlug: '  ' })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect((await api.apps.get(FTM)).engineSlug).toBeNull()
  })

  it('frees the engine when its app is deleted', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const first = await api.apps.create({ name: 'First', url: 'https://first.example.org/' })
    await api.apps.update(first.id, { engineSlug: 'sight-words' })
    await api.apps.remove(first.id)
    await expect(api.apps.update(FTM, { engineSlug: 'sight-words' })).resolves.toMatchObject({ engineSlug: 'sight-words' })
  })

  it('checks the engine before the name, refuses a slug over 64 characters, and saves nothing when nothing changes (as the API)', async () => {
    // A clock that moves on every read, so a save always gets a new updatedAt.
    let tick = Date.parse('2026-12-11T00:00:00.000Z')
    const { api } = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed(), now: () => new Date((tick += 1000)) })
    const other = await api.apps.create({ name: 'Other', url: 'https://other.example.org/' })
    await api.apps.update(other.id, { engineSlug: 'feed-the-monster' })
    // A taken name and a held engine: the engine is refused first.
    await expect(api.apps.update(FTM, { name: 'Other', engineSlug: 'feed-the-monster' })).rejects.toMatchObject({ status: 409, code: 'ENGINE_ALREADY_LINKED' })
    await expect(api.apps.update(FTM, { engineSlug: 'x'.repeat(65) })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      details: [{ path: ['engineSlug'] }],
    })
    const linked = await api.apps.update(FTM, { engineSlug: 'sight-words' })
    await expect(api.apps.update(FTM, { engineSlug: 'sight-words' })).resolves.toMatchObject({ updatedAt: linked.updatedAt })
    await expect(api.apps.update(FTM, {})).resolves.toMatchObject({ updatedAt: linked.updatedAt })
  })

  it('lets only admins link (403 for editors)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.apps.update(FTM, { engineSlug: 'feed-the-monster' })).rejects.toMatchObject({ status: 403 })
  })
})

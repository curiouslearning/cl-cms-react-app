import { ApiError } from '../errors'
import type { JsonObject } from '../types'
import { mockValidate } from './apps'
import { createMockApi } from './createMockApi'
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'
import ftmContentSchema from './fixtures/ftm-content-schema.json'
import { APP_SEED_IDS } from './seed'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const schema = (version: string, extra: JsonObject = {}): JsonObject => ({ type: 'object', 'x-schema-version': version, ...extra })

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
      },
    ])
    const app = await api.apps.get(FTM)
    // Spec 013: the app's schema is its active version's compiled authoring schema (the import of the FTM file).
    expect(app.schema).toEqual((await api.schemas.active(FTM)).compiled)
    expect(app.schema['x-schema-version']).toBe(ftmContentSchema['x-schema-version'])
    expect(app).toMatchObject({
      schemaVersion: '2.1.0',
      schemaUrl: 'http://localhost:5720/content-schema.json',
      schemaFetchedAt: null,
    })
  })

  it('lists apps by name', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.apps.create({ name: 'Alpha', url: 'https://a.example.org/', schema: schema('1') })
    expect((await api.apps.list()).map((a) => a.name)).toEqual(['Alpha', 'Feed The Monster', 'FTM references preview', 'Word Garden (legacy)'])
  })

  it('creates an app for admins, trimming the name and copying x-schema-version', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const app = await api.apps.create({ name: '  Demo  ', url: 'https://demo.example.org/', schema: schema('2.0.0') })
    expect(app).toMatchObject({ name: 'Demo', url: 'https://demo.example.org/', schemaVersion: '2.0.0' })
    await expect(api.apps.get(app.id)).resolves.toEqual(app)
  })

  it.each([
    ['an empty name', { name: '  ' }, 'name must be 1–100 characters'],
    ['a name over 100 characters', { name: 'x'.repeat(101) }, 'name must be 1–100 characters'],
    ['a relative URL', { url: '/play' }, 'url must be an absolute http or https URL'],
    ['a non-http URL', { url: 'ftp://x.org/' }, 'url must be an absolute http or https URL'],
    ['a URL with a username or password', { url: 'https://u:p@x.org/' }, 'url must not contain a username or password'],
    ['a schema without x-schema-version', { schema: { type: 'object' } }, 'schema must have a string "x-schema-version"'],
    ['a numeric x-schema-version', { schema: { 'x-schema-version': 1 } }, 'schema must have a string "x-schema-version"'],
  ])('refuses %s with 400', async (_, change, message) => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const input = { name: 'Demo', url: 'https://demo.example.org/', schema: schema('1'), ...change }
    await expect(api.apps.create(input)).rejects.toEqual(new ApiError(message, 400))
  })

  it('loads the schema from the app when none is uploaded, stamping when (contract v2 §4)', async () => {
    const fetchSchema = jest.fn(() => ({ ...ftmContentSchema, 'x-schema-version': '3.0.0' }))
    const now = new Date('2026-10-13T08:00:00.000Z')
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema, now: () => now })
    const app = await api.apps.create({ name: 'Demo', url: 'https://demo.example.org/play?x=1' })
    expect(fetchSchema).toHaveBeenCalledWith('https://demo.example.org/play/content-schema.json')
    expect(app).toMatchObject({
      schemaVersion: '3.0.0',
      schemaUrl: 'https://demo.example.org/play/content-schema.json',
      schemaFetchedAt: now.toISOString(),
    })
  })

  it('loads from the folder of an app URL that names a file (amended contract §4)', async () => {
    const fetchSchema = jest.fn(() => ftmContentSchema)
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema })
    const app = await api.apps.create({ name: 'Demo', url: 'https://x.org/a/b.html' })
    expect(fetchSchema).toHaveBeenCalledWith('https://x.org/a/content-schema.json')
    expect(app.schemaUrl).toBe('https://x.org/a/content-schema.json')
  })

  it('serves the seeded FTM schema by default, and fails to load from .invalid hosts with 422', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.apps.create({ name: 'Demo', url: 'https://demo.example.org/' })).resolves.toMatchObject({ schemaVersion: '2.1.0' })
    await expect(api.apps.create({ name: 'Gone', url: 'https://gone.invalid/' })).rejects.toEqual(
      new ApiError("Could not fetch the app schema from https://gone.invalid/content-schema.json: the host could not be reached", 422),
    )
    // The seed's three apps and Demo.
    await expect(api.apps.list()).resolves.toHaveLength(4)
  })

  it.each([
    ['an answer that is not a JSON object', () => [1], 422, 'the answer is not a JSON object'],
    ['a schema without x-schema-version', () => ({ type: 'object' }), 400, 'schema must have a string "x-schema-version"'],
  ])('refuses a loaded schema that is %s', async (_, fetchSchema, status, message) => {
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema })
    await expect(api.apps.create({ name: 'Demo', url: 'https://demo.example.org/' })).rejects.toMatchObject({
      status,
      message: expect.stringContaining(message),
    })
  })

  it('keeps an uploaded schema without loading one (schemaFetchedAt null)', async () => {
    const fetchSchema = jest.fn()
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema })
    const app = await api.apps.create({ name: 'Demo', url: 'https://demo.example.org/', schema: schema('2') })
    expect(fetchSchema).not.toHaveBeenCalled()
    expect(app).toMatchObject({ schemaVersion: '2', schemaFetchedAt: null })
  })

  it('reloads the schema from the app for admins; contents keep their schema version (contract v2 §4)', async () => {
    let version = '1.1.0'
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema: () => ({ ...ftmContentSchema, 'x-schema-version': version }) })
    const app = await api.apps.reloadSchema(FTM)
    expect(app).toMatchObject({ schemaVersion: '1.1.0', schemaFetchedAt: expect.any(String) })
    expect(app.schema['x-schema-version']).toBe('1.1.0')
    expect((await api.appContents.list(FTM))[0]?.schemaVersion).toBe('2.1.0')
    version = ''
    await expect(api.apps.reloadSchema(FTM)).rejects.toMatchObject({ status: 400 })
    await expect(api.apps.get(FTM)).resolves.toMatchObject({ schemaVersion: '1.1.0' })
  })

  it('answers reloads that fail with 422, 404 for an unknown app and 403 for non-admins', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    await api.apps.update(FTM, { url: 'https://ftm.invalid/' })
    await expect(api.apps.reloadSchema(FTM)).rejects.toMatchObject({ status: 422 })
    await expect(api.apps.reloadSchema('nope')).rejects.toMatchObject({ status: 404 })
    controls.signInAs('user')
    await expect(api.apps.reloadSchema(FTM)).rejects.toMatchObject({ status: 403 })
  })

  it('forgets when a schema was loaded once a file replaces it', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.apps.reloadSchema(FTM)
    await expect(api.apps.update(FTM, { schema: schema('9') })).resolves.toMatchObject({ schemaFetchedAt: null })
  })

  it('refuses a duplicate name with 409, on create and on rename', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const input = { name: 'Feed The Monster', url: 'https://x.org/', schema: schema('1') }
    await expect(api.apps.create(input)).rejects.toMatchObject({ status: 409 })
    const other = await api.apps.create({ ...input, name: 'Other' })
    await expect(api.apps.update(other.id, { name: 'Feed The Monster' })).rejects.toMatchObject({ status: 409 })
    await expect(api.apps.update(FTM, { name: 'Feed The Monster' })).resolves.toMatchObject({ name: 'Feed The Monster' })
  })

  it('updates any of name, URL and schema; contents keep their own schema version', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const app = await api.apps.update(FTM, { url: 'https://ftm.example.org/?a=1', schema: { ...ftmContentSchema, 'x-schema-version': '1.1.0' } })
    expect(app).toMatchObject({ name: 'Feed The Monster', url: 'https://ftm.example.org/?a=1', schemaVersion: '1.1.0' })
    expect((await api.appContents.list(FTM))[0]?.schemaVersion).toBe('2.1.0')
  })

  it('refuses app writes from non-admins with 403, and lets every role read', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.apps.create({ name: 'X', url: 'https://x.org/', schema: schema('1') })).rejects.toMatchObject({ status: 403 })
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
    const s = schema('1', { properties: { a: { type: 'integer' }, b: { type: 'number' } } })
    expect(mockValidate(s, { a: 1.5, b: 'x' })).toEqual([
      { path: '/a', message: 'must be integer' },
      { path: '/b', message: 'must be number' },
    ])
    expect(mockValidate(s, { a: 2, b: 2.5 })).toEqual([])
  })
})

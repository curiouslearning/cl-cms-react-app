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
  it('seeds Feed The Monster with the FTM schema 1.0.0 and one content', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect(await api.apps.list()).toEqual([
      {
        id: FTM,
        name: 'Feed The Monster',
        url: 'http://localhost:8080/',
        schemaVersion: '1.0.0',
        contentCount: 1,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
    ])
    const app = await api.apps.get(FTM)
    expect(app.schema).toEqual(ftmContentSchema)
    expect(app.schemaVersion).toBe('1.0.0')
  })

  it('lists apps by name', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.apps.create({ name: 'Alpha', url: 'https://a.example.org/', schema: schema('1') })
    expect((await api.apps.list()).map((a) => a.name)).toEqual(['Alpha', 'Feed The Monster'])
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
    ['a schema without x-schema-version', { schema: { type: 'object' } }, 'schema must have a string "x-schema-version"'],
    ['a numeric x-schema-version', { schema: { 'x-schema-version': 1 } }, 'schema must have a string "x-schema-version"'],
  ])('refuses %s with 400', async (_, change, message) => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const input = { name: 'Demo', url: 'https://demo.example.org/', schema: schema('1'), ...change }
    await expect(api.apps.create(input)).rejects.toEqual(new ApiError(message, 400))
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
    expect((await api.appContents.list(FTM))[0]?.schemaVersion).toBe('1.0.0')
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
    await expect(api.apps.list()).resolves.toEqual([])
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
        schemaVersion: '1.0.0',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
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
    expect(created).toMatchObject({ appId: FTM, name: 'Swahili', langCode: 'sw', schemaVersion: '1.0.0', data: ftmEnglishStarter })
    expect((await api.appContents.list(FTM)).map((c) => c.name)).toEqual(['English – starter levels', 'Swahili'])
    expect((await api.apps.list())[0]?.contentCount).toBe(2)
  })

  it('answers 422 with the problems of an empty document', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const error: unknown = await api.appContents.create(FTM, { name: 'Empty', langCode: 'en', data: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    if (!(error instanceof ApiError)) return
    expect(error.status).toBe(422)
    expect(error.message).toBe("Content does not match the app's schema (8 problems)")
    expect(error.issues[0]).toEqual({ path: '/', message: "must have required property 'title'" })
    expect(error.issues).toHaveLength(8)
  })

  it('answers 422 for extra and wrongly typed top-level fields', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const data = { ...ftmEnglishStarter, RightToLeft: 'no', extra: 1 }
    await expect(api.appContents.create(FTM, { name: 'Bad', langCode: 'en', data })).rejects.toMatchObject({
      status: 422,
      issues: [
        { path: '/', message: 'must NOT have additional properties (extra)' },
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

  it('re-validates on update and stamps the app’s current schema version', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.apps.update(FTM, { schema: { ...ftmContentSchema, 'x-schema-version': '1.1.0' } })
    const updated = await api.appContents.update(FTM, STARTER, { name: 'Renamed' })
    expect(updated).toMatchObject({ name: 'Renamed', schemaVersion: '1.1.0' })
    await expect(api.appContents.update(FTM, STARTER, { data: {} })).rejects.toMatchObject({ status: 422 })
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

  it('builds launch addresses from the configured API base and the CMS’s origin', () => {
    const { api } = createMockApi({ signedInAs: 'user', apiBaseUrl: 'https://api.example.org' })
    expect(api.appContents.launchUrl('http://localhost:8080/', STARTER)).toBe(
      `http://localhost:8080/?content=${encodeURIComponent(`https://api.example.org/api/public/contents/${STARTER}`)}`,
    )
    const sameOrigin = createMockApi({ signedInAs: 'user' })
    expect(new URL(sameOrigin.api.appContents.launchUrl('http://localhost:8080/', STARTER)).searchParams.get('content')).toBe(
      `${window.location.origin}/api/public/contents/${STARTER}`,
    )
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

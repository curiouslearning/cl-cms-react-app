import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError, NetworkError } from '../errors'
import type { LanguagePackUpload } from '../types'
import { createTransport, type FetchLike, type Transport } from './transport'
import { httpUploads } from './uploads'

const zip = (name = 'pack.zip') => new File([new Uint8Array(16)], name, { type: 'application/zip' })
const engineItem = { ...fx.contentItemJson, kind: 'engine', langCode: null, languageDisplayName: null, hasIcon: false }
const result = (item: object, deduped = false) => ({ item, autoAddedTo: null, deduped })

function setup(routes: Parameters<typeof fakeFetch>[0]) {
  const fake = fakeFetch(routes)
  let n = 0
  const uploads = httpUploads(createTransport({ baseUrl: '', fetch: fake.fetch }), {
    newKey: () => {
      n += 1
      return `key-${String(n)}`
    },
  })
  return { fake, uploads }
}

/** The fields of the recorded multipart body, without the file. */
function fields(form: FormData | null): Record<string, string> {
  const out: Record<string, string> = {}
  form?.forEach((value, name) => {
    if (typeof value === 'string') out[name] = value
  })
  return out
}

describe('HTTP uploads: engines (US4 scenario 1, FR-008)', () => {
  const meta = { title: 'Word Garden', urlTemplate: 'https://g.example.org/{lang}', hasCoreLevel: false, orientation: 'landscape' as const }

  it('uploads a first engine version as multipart, with its settings and an idempotency key', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': { status: 201, json: result(engineItem) } })
    const file = zip('engine.zip')
    await expect(uploads.uploadEngine({ engineSlug: 'wordgarden', file, versionNotes: 'First', meta })).resolves.toMatchObject({
      item: { id: fx.contentItemJson.id, kind: 'engine' },
      // A server without the requirements feature (CLT-129) sends none.
      requirements: null,
      // Nor does one without the schema file reading (Git Issue 119).
      schema: null,
    })
    const call = fake.only()
    expect(call).toMatchObject({ method: 'POST', path: '/api/content-items', credentials: 'include' })
    expect(call.headers['idempotency-key']).toBe('key-1')
    expect(call.headers['content-type']).toBeUndefined()
    expect(fields(call.form)).toEqual({
      kind: 'engine',
      engineSlug: 'wordgarden',
      versionNotes: 'First',
      title: 'Word Garden',
      urlTemplate: 'https://g.example.org/{lang}',
      hasCoreLevel: 'false',
      orientation: 'landscape',
    })
    const sent = call.form?.get('file')
    expect(sent).toBeInstanceOf(File)
    expect(sent instanceof File ? sent.name : '').toBe('engine.zip')
  })

  it('sends no engine settings for a new version without them', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': { status: 201, json: result(engineItem) } })
    await uploads.uploadEngine({ engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null })
    expect(fields(fake.only().form)).toEqual({ kind: 'engine', engineSlug: 'wordgarden', versionNotes: '' })
  })

  it.each([
    [{ outcome: 'saved', revision: 3 }],
    [{ outcome: 'unchanged', revision: 1 }],
    [{ outcome: 'invalid', message: 'rules.0.minCount: Too small' }],
    [{ outcome: 'error', message: 'connection lost' }],
    [{ outcome: 'none' }],
  ])('passes on what became of the ZIP requirements file: %o (CLT-129)', async (requirements) => {
    const { uploads } = setup({ 'POST /api/content-items': { status: 201, json: { ...result(engineItem), requirements } } })
    const answer = await uploads.uploadEngine({ engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null })
    expect(answer.requirements).toEqual(requirements)
  })

  it('refuses a requirements outcome it does not know (CLT-129)', async () => {
    const { uploads } = setup({
      'POST /api/content-items': { status: 201, json: { ...result(engineItem), requirements: { outcome: 'lost' } } },
    })
    await expect(uploads.uploadEngine({ engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null })).rejects.toThrow(
      'The CMS server sent an unexpected answer',
    )
  })

  it.each([
    [{ outcome: 'none' }],
    [{ outcome: 'proposed', appId: 'ftm' }],
    [{ outcome: 'unchanged', appId: 'ftm', revision: 2 }],
    [{ outcome: 'unlinked' }],
    [{ outcome: 'invalid', message: 'content-schema.json: is not JSON' }],
    [{ outcome: 'error', message: 'connection lost' }],
  ])('passes on what became of the ZIP schema file: %o (Git Issue 119)', async (schema) => {
    const { uploads } = setup({ 'POST /api/content-items': { status: 201, json: { ...result(engineItem), requirements: null, schema } } })
    const answer = await uploads.uploadEngine({ engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null })
    expect(answer.schema).toEqual(schema)
  })

  it('refuses a schema outcome it does not know (Git Issue 119)', async () => {
    const { uploads } = setup({ 'POST /api/content-items': { status: 201, json: { ...result(engineItem), schema: { outcome: 'saved', revision: 1 } } } })
    await expect(uploads.uploadEngine({ engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null })).rejects.toThrow(
      'The CMS server sent an unexpected answer',
    )
  })

  it('reuses the key when the same file is resubmitted after no answer, so the server replays it (US4 scenario 2)', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [{ reject: new TypeError('Failed to fetch') }, { status: 200, json: result(engineItem, true) }],
    })
    const file = zip()
    const u = { engineSlug: 'wordgarden', file, versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toBeInstanceOf(NetworkError)
    await expect(uploads.uploadEngine(u)).resolves.toMatchObject({ item: { kind: 'engine' } })
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-1'])
  })

  it.each<[string, number, Record<string, string>]>([
    ['a server error', 500, {}],
    ['an upload still in progress (409 with Retry-After)', 409, { 'Retry-After': '2' }],
    ['a rate limit', 429, { 'Retry-After': '30' }],
  ])('keeps the key after %s', async (_, status, headers) => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [
        { status, headers, json: fx.errorJson('X', 'Try later') },
        { status: 201, json: result(engineItem) },
      ],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toBeInstanceOf(ApiError)
    await uploads.uploadEngine(u)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-1'])
  })

  it('starts a new key after a definite answer: success, or a refusal such as a file too large (US4 scenario 5)', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [
        { status: 201, json: result(engineItem) },
        { status: 413, json: fx.errorJson('PAYLOAD_TOO_LARGE', 'The file is over 200 MB') },
        { status: 201, json: result(engineItem) },
      ],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await uploads.uploadEngine(u)
    await expect(uploads.uploadEngine(u)).rejects.toEqual(new ApiError('The file is over 200 MB', 413))
    await uploads.uploadEngine(u)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2', 'key-3'])
  })

  it.each([
    ['the key was already used for a different upload', 'Idempotency-Key already used for a different upload'],
    ['the earlier upload no longer exists', 'The upload for this Idempotency-Key no longer exists'],
  ])('starts a new key after a 409 without Retry-After (%s), instead of getting stuck', async (_, message) => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [
        { status: 409, json: fx.errorJson('CONFLICT', message) },
        { status: 201, json: result(engineItem) },
      ],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toEqual(new ApiError(message, 409))
    await uploads.uploadEngine(u)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2'])
  })

  it.each<[string, Record<string, unknown>]>([
    ['the engine slug', { engineSlug: 'other-engine' }],
    ['the version notes', { versionNotes: 'changed' }],
  ])('starts a new key when %s changes for the same file after an uncertain failure', async (_, change) => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [{ reject: new TypeError('Failed to fetch') }, { status: 201, json: result(engineItem) }],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toBeInstanceOf(NetworkError)
    await uploads.uploadEngine({ ...u, ...change })
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2'])
  })

  it('passes a 415 refusal on with its message and starts a new key next time', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [
        { status: 415, json: fx.errorJson('UNSUPPORTED_MEDIA_TYPE', 'Uploads must be multipart/form-data') },
        { status: 201, json: result(engineItem) },
      ],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toEqual(new ApiError('Uploads must be multipart/form-data', 415))
    await uploads.uploadEngine(u)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2'])
  })

  it('gives different files different keys', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': { status: 201, json: result(engineItem) } })
    await uploads.uploadEngine({ engineSlug: 'a', file: zip(), versionNotes: '', meta: null })
    await uploads.uploadEngine({ engineSlug: 'a', file: zip(), versionNotes: '', meta: null })
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2'])
  })

  it('makes a random key by default', async () => {
    const fake = fakeFetch({ 'POST /api/content-items': { status: 201, json: result(engineItem) } })
    const uploads = httpUploads(createTransport({ baseUrl: '', fetch: fake.fetch }))
    await uploads.uploadEngine({ engineSlug: 'a', file: zip(), versionNotes: '', meta: null })
    expect(fake.only().headers['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe('HTTP uploads: cores (US4 scenario 1)', () => {
  const coreItem = { ...fx.contentItemJson, kind: 'core', bookSlug: 'the-lion', bookTitle: 'The Lion', langCode: null }

  it('uploads a core as multipart with its book slug and title', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': { status: 201, json: result(coreItem) } })
    await expect(
      uploads.uploadCore({ engineSlug: 'storybook', bookSlug: 'the-lion', bookTitle: 'The Lion', versionNotes: 'v1', file: zip() }),
    ).resolves.toMatchObject({ item: { kind: 'core', bookSlug: 'the-lion' } })
    const call = fake.only()
    expect(call.headers['idempotency-key']).toBe('key-1')
    expect(fields(call.form)).toEqual({
      kind: 'core',
      engineSlug: 'storybook',
      bookSlug: 'the-lion',
      bookTitle: 'The Lion',
      versionNotes: 'v1',
    })
  })

  it('passes a refusal on with its message (a book slug not reserved)', async () => {
    const { uploads } = setup({
      'POST /api/content-items': { status: 400, json: fx.errorJson('BAD_REQUEST', 'Reserve the book slug first') },
    })
    await expect(
      uploads.uploadCore({ engineSlug: 'storybook', bookSlug: 'x', bookTitle: 'X', versionNotes: '', file: zip() }),
    ).rejects.toEqual(new ApiError('Reserve the book slug first', 400))
  })
})

describe('HTTP uploads: language packs (US4 scenario 1)', () => {
  const png = () => new File([new Uint8Array(8)], 'icon.png', { type: 'image/png' })

  it('uploads a language pack with its icon, and no book slug for a two-tier engine', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': { status: 201, json: { item: fx.contentItemJson, autoAddedTo: 'mf-sw', deduped: false } },
    })
    await expect(
      uploads.uploadLanguagePack({ engineSlug: 'wordgarden', langCode: 'sw', bookSlug: null, versionNotes: 'v3', file: zip(), icon: png() }),
    ).resolves.toMatchObject({ kind: 'lang', langCode: 'sw', hasIcon: true })
    const call = fake.only()
    expect(fields(call.form)).toEqual({ kind: 'lang', engineSlug: 'wordgarden', langCode: 'sw', versionNotes: 'v3' })
    const icon = call.form?.get('icon')
    expect(icon instanceof File ? icon.name : '').toBe('icon.png')
    expect(call.headers['idempotency-key']).toBe('key-1')
  })

  it('sends the book slug and the icon for a core-level engine', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': { status: 201, json: result(fx.contentItemJson) } })
    await uploads.uploadLanguagePack({ engineSlug: 'storybook', langCode: 'sw', bookSlug: 'the-lion', versionNotes: '', file: zip(), icon: png() })
    const call = fake.only()
    expect(fields(call.form)).toMatchObject({ bookSlug: 'the-lion' })
    const icon = call.form?.get('icon')
    expect(icon instanceof File ? icon.name : '').toBe('icon.png')
  })

  it('does not accept a language pack upload without an icon (spec 019)', () => {
    const base = { engineSlug: 'wordgarden', langCode: 'sw', bookSlug: null, versionNotes: '', file: zip() }
    // Each directive fails typecheck if the type loosens: icon is required for language packs (spec 019, CLT-206).
    // @ts-expect-error no icon at all
    const missing: LanguagePackUpload = base
    // @ts-expect-error "no icon" is not an icon
    const none: LanguagePackUpload = { ...base, icon: null }
    expect([missing, none].map((u) => u.icon ?? null)).toEqual([null, null])
  })

  it('says when to try again while the same upload is still in progress (US4 scenario 5)', async () => {
    const { uploads } = setup({
      'POST /api/content-items': {
        status: 409,
        headers: { 'Retry-After': '3' },
        json: fx.errorJson('CONFLICT', 'This upload is already in progress.'),
      },
    })
    await expect(
      uploads.uploadLanguagePack({ engineSlug: 'wordgarden', langCode: 'sw', bookSlug: null, versionNotes: '', file: zip(), icon: png() }),
    ).rejects.toEqual(new ApiError('This upload is already in progress. Try again in 3 s.', 409))
  })
})

describe('HTTP uploads: the key follows the whole upload, not just the file (T032)', () => {
  const png = () => new File([new Uint8Array(8)], 'icon.png', { type: 'image/png' })
  const lang = (over: Partial<LanguagePackUpload> = {}): LanguagePackUpload => ({
    engineSlug: 'wordgarden',
    langCode: 'sw',
    bookSlug: null,
    versionNotes: '',
    file: zip(),
    icon: png(),
    ...over,
  })

  it.each<[string, (base: LanguagePackUpload) => LanguagePackUpload]>([
    ['the language', (b) => ({ ...b, langCode: 'zu' })],
    ['the book slug', (b) => ({ ...b, bookSlug: 'the-lion' })],
    ['the icon', (b) => ({ ...b, icon: png() })],
  ])('starts a new key when %s changes', async (_, change) => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [{ reject: new TypeError('Failed to fetch') }, { status: 201, json: result(fx.contentItemJson) }],
    })
    const base = lang()
    await expect(uploads.uploadLanguagePack(base)).rejects.toBeInstanceOf(NetworkError)
    await uploads.uploadLanguagePack(change(base))
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2'])
  })

  it('reuses the key for the same file, fields and icon', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [{ reject: new TypeError('Failed to fetch') }, { status: 200, json: result(fx.contentItemJson, true) }],
    })
    const base = lang({ icon: png() })
    await expect(uploads.uploadLanguagePack(base)).rejects.toBeInstanceOf(NetworkError)
    await uploads.uploadLanguagePack({ ...base })
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-1'])
  })
})

describe('HTTP uploads: one key per file and fingerprint (T039)', () => {
  const png = (name = 'icon.png') => new File([new Uint8Array(8)], name, { type: 'image/png' })
  const dropped = { reject: new TypeError('Failed to fetch') }

  it('reuses the first key when a field is changed and then changed back', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': [dropped, dropped, dropped] })
    const file = zip()
    const a = { engineSlug: 'wordgarden', file, versionNotes: 'A', meta: null }
    const b = { ...a, versionNotes: 'B' }
    await expect(uploads.uploadEngine(a)).rejects.toBeInstanceOf(NetworkError)
    await expect(uploads.uploadEngine(b)).rejects.toBeInstanceOf(NetworkError)
    await expect(uploads.uploadEngine(a)).rejects.toBeInstanceOf(NetworkError)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2', 'key-1'])
  })

  // The server's key ignores the icon; the client's does not, so a new icon is never dropped by a replay (spec 019, R4).
  it('gives a replaced icon its own key, and the first icon its first key again', async () => {
    const { fake, uploads } = setup({ 'POST /api/content-items': [dropped, dropped, dropped] })
    const file = zip()
    const first = png('first.png')
    const u = { engineSlug: 'wordgarden', langCode: 'sw', bookSlug: null, versionNotes: '', file }
    await expect(uploads.uploadLanguagePack({ ...u, icon: first })).rejects.toBeInstanceOf(NetworkError)
    await expect(uploads.uploadLanguagePack({ ...u, icon: png('second.png') })).rejects.toBeInstanceOf(NetworkError)
    await expect(uploads.uploadLanguagePack({ ...u, icon: first })).rejects.toBeInstanceOf(NetworkError)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-2', 'key-1'])
  })

  it('does not let one finished upload delete the key of another one still pending for the same file', async () => {
    // A fetch whose answers the test releases by hand, to run two uploads of one file at the same time.
    const answers: ((reply: Response | Error) => void)[] = []
    const sent: string[] = []
    const fetch: FetchLike = (_input, init) => {
      sent.push(new Headers(init.headers).get('Idempotency-Key') ?? '')
      return new Promise((resolve, reject) => {
        answers.push((reply) => (reply instanceof Error ? reject(reply) : resolve(reply)))
      })
    }
    let n = 0
    const uploads = httpUploads(createTransport({ baseUrl: '', fetch }), { newKey: () => `key-${String(++n)}` })
    const file = zip()
    const a = { engineSlug: 'wordgarden', file, versionNotes: 'A', meta: null }
    const b = { ...a, versionNotes: 'B' }
    const first = uploads.uploadEngine(a)
    const second = uploads.uploadEngine(b)
    answers[0]?.(new Response(JSON.stringify(result(engineItem)), { status: 201 }))
    await first
    answers[1]?.(new TypeError('Failed to fetch'))
    await expect(second).rejects.toBeInstanceOf(NetworkError)
    const retry = uploads.uploadEngine(b)
    answers[2]?.(new Response(JSON.stringify(result(engineItem)), { status: 201 }))
    await retry
    expect(sent).toEqual(['key-1', 'key-2', 'key-2'])
  })

  it('keeps the key after a 2xx whose body is malformed: the server may have stored the upload', async () => {
    const { fake, uploads } = setup({
      'POST /api/content-items': [{ status: 201, json: { item: { id: 1 } } }, { status: 200, json: result(engineItem, true) }],
    })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toThrow('The CMS server sent an unexpected answer')
    await uploads.uploadEngine(u)
    expect(fake.calls.map((c) => c.headers['idempotency-key'])).toEqual(['key-1', 'key-1'])
  })

  it('keeps the key after an error that is not an ApiError at all', async () => {
    const keys: string[] = []
    const transport: Transport = {
      request: (_m, _p, _d, options) => {
        keys.push(options?.headers?.['Idempotency-Key'] ?? '')
        return Promise.reject(new RangeError('decoder bug'))
      },
      send: () => Promise.resolve(),
      requestOrEmpty: () => Promise.resolve(null),
      text: () => Promise.resolve(''),
    }
    let n = 0
    const uploads = httpUploads(transport, { newKey: () => `key-${String(++n)}` })
    const u = { engineSlug: 'wordgarden', file: zip(), versionNotes: '', meta: null }
    await expect(uploads.uploadEngine(u)).rejects.toThrow('decoder bug')
    await expect(uploads.uploadEngine(u)).rejects.toThrow('decoder bug')
    expect(keys).toEqual(['key-1', 'key-1'])
  })
})

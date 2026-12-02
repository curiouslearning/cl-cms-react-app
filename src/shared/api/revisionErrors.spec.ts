import { ApiError, NetworkError } from './errors'
import { readPublishError, readRollbackError } from './revisionErrors'

const refusal = (status: number, code: string, details?: unknown, message = 'The server says no') =>
  new ApiError(message, status, { code, details })

const file = { path: 'static/packs/p1/manifest.json', kind: 'lang-pack', langCode: 'es', appId: 'ftm::es', engine: 'ftm', packId: 'p1' }

describe('readPublishError (spec 021, the API contract table)', () => {
  it('reads PUBLISH_RUNNING: who started the running publish and when', () => {
    const details = { number: 5, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-20T10:00:00.000Z', releasesAt: '2026-11-20T10:10:00.000Z' }
    expect(readPublishError(refusal(409, 'PUBLISH_RUNNING', details))).toMatchObject({
      code: 'PUBLISH_RUNNING',
      message: 'The server says no',
      startedBy: 'other@curiouslearning.org',
      startedAt: '2026-11-20T10:00:00.000Z',
      liveChanged: false,
    })
  })

  it('reads PUBLISH_TAKEN_OVER with what was already written', () => {
    const details = { revision: 4, written: ['static/v2/languages/en.json'], indexWritten: false }
    expect(readPublishError(refusal(409, 'PUBLISH_TAKEN_OVER', details))).toMatchObject({
      code: 'PUBLISH_TAKEN_OVER',
      revision: 4,
      written: ['static/v2/languages/en.json'],
      indexWritten: false,
    })
  })

  it('reads NOTHING_TO_PUBLISH and V2_INVALID_FILE with their revision', () => {
    expect(readPublishError(refusal(422, 'NOTHING_TO_PUBLISH', { revision: 4 }))).toMatchObject({ code: 'NOTHING_TO_PUBLISH', revision: 4 })
    const invalid = { revision: 6, file: 'static/v2/index.json', issues: [{ field: '/apps', message: 'bad' }] }
    expect(readPublishError(refusal(422, 'V2_INVALID_FILE', invalid))).toMatchObject({ code: 'V2_INVALID_FILE', revision: 6 })
  })

  it('reads MISSING_FILES with each file, keeping a file that lacks its app or language', () => {
    const bare = { path: 'static/icons/x.png', kind: 'icon' }
    expect(readPublishError(refusal(422, 'MISSING_FILES', { revision: 4, missing: [file, bare] }))).toEqual({
      code: 'MISSING_FILES',
      message: 'The server says no',
      revision: 4,
      written: [],
      liveChanged: false,
      missing: [file, { path: 'static/icons/x.png', kind: 'icon', langCode: null, appId: null, engine: null, packId: null }],
    })
  })

  it('reads the 503s with the written files and liveChanged', () => {
    const partWay = { revision: 4, failedPath: 'static/v2/languages/es.json', written: ['static/v2/languages/en.json'], liveChanged: true }
    expect(readPublishError(refusal(503, 'PUBLISH_WRITE_FAILED', partWay))).toMatchObject({
      code: 'PUBLISH_WRITE_FAILED',
      written: ['static/v2/languages/en.json'],
      liveChanged: true,
    })
    expect(readPublishError(refusal(503, 'PUBLISH_INTERRUPTED', { revision: 4, written: [], liveChanged: false }))).toMatchObject({
      code: 'PUBLISH_INTERRUPTED',
      liveChanged: false,
    })
    expect(readPublishError(refusal(503, 'STORAGE_UNAVAILABLE', { revision: 4 }))).toMatchObject({ code: 'STORAGE_UNAVAILABLE', revision: 4 })
  })

  it('falls back on malformed or missing details instead of throwing', () => {
    expect(readPublishError(refusal(503, 'PUBLISH_WRITE_FAILED', { revision: 'x', written: 'en.json', liveChanged: 'yes' }))).toMatchObject({
      revision: null,
      written: [],
      liveChanged: false,
    })
    expect(readPublishError(refusal(422, 'MISSING_FILES', undefined))).toMatchObject({ code: 'MISSING_FILES', missing: [], revision: null })
    expect(readPublishError(refusal(409, 'PUBLISH_RUNNING', null))).toMatchObject({ startedBy: null, startedAt: null })
    expect(readPublishError(refusal(422, 'MISSING_FILES', { missing: [{ kind: 'icon' }, file] }))).toMatchObject({ missing: [file] })
  })

  it('reads an unknown code or a plain refusal as "other", with its status and message', () => {
    expect(readPublishError(new ApiError('Read-only access', 403, { code: 'FORBIDDEN' }))).toEqual({
      code: 'other',
      message: 'Read-only access',
      status: 403,
      revision: null,
      written: [],
      liveChanged: false,
    })
    expect(readPublishError(new Error('boom'))).toMatchObject({ code: 'other', message: 'boom', status: null })
  })

  it('reads liveChanged on any code that sends it', () => {
    expect(readPublishError(refusal(409, 'SOMETHING_NEW', { written: ['a'], liveChanged: true }))).toMatchObject({ code: 'other', liveChanged: true, written: ['a'] })
  })

  it('reads a success it could not decode as "unknown": the publish ran (spec D2, T012)', () => {
    expect(readPublishError(new ApiError('The CMS server sent an unexpected answer (not JSON).', 201))).toEqual({
      code: 'unknown',
      message: 'The CMS server sent an unexpected answer (not JSON).',
      status: 201,
    })
  })

  it('reads a 5xx without one of the contract\'s publish codes as "unknown" (a gateway timeout, an unexpected error)', () => {
    expect(readPublishError(new ApiError('HTTP 504', 504))).toMatchObject({ code: 'unknown', status: 504 })
    expect(readPublishError(refusal(500, 'INTERNAL_ERROR'))).toMatchObject({ code: 'unknown', status: 500 })
    expect(readPublishError(refusal(503, 'STORAGE_UNAVAILABLE', { revision: 4 }))).toMatchObject({ code: 'STORAGE_UNAVAILABLE' })
  })

  it('reads a request that got no answer as "no-answer"', () => {
    expect(readPublishError(new NetworkError())).toMatchObject({ code: 'no-answer' })
  })
})

describe('readRollbackError (spec 025, the API spec 036 rollback table)', () => {
  it('reads ROLLBACK_TARGET_NOT_PUBLISHED with the target and its state', () => {
    expect(readRollbackError(refusal(409, 'ROLLBACK_TARGET_NOT_PUBLISHED', { number: 2, state: 'failed' }))).toEqual({
      code: 'ROLLBACK_TARGET_NOT_PUBLISHED',
      message: 'The server says no',
      number: 2,
      state: 'failed',
    })
  })

  it('reads ROLLBACK_TARGET_LIVE with the target', () => {
    expect(readRollbackError(refusal(409, 'ROLLBACK_TARGET_LIVE', { number: 3 }))).toEqual({ code: 'ROLLBACK_TARGET_LIVE', message: 'The server says no', number: 3 })
  })

  it('reads a 404 as NOT_FOUND', () => {
    expect(readRollbackError(refusal(404, 'NOT_FOUND'))).toEqual({ code: 'NOT_FOUND', message: 'The server says no' })
  })

  it('tolerates malformed target details', () => {
    expect(readRollbackError(refusal(409, 'ROLLBACK_TARGET_NOT_PUBLISHED', 'oops'))).toMatchObject({ number: null, state: null })
  })

  it('reads every code it shares with publish as publish does (MISSING_FILES, no answer)', () => {
    expect(readRollbackError(refusal(422, 'MISSING_FILES', { revision: 7, missing: [file] }))).toMatchObject({ code: 'MISSING_FILES', revision: 7, missing: [file] })
    expect(readRollbackError(new NetworkError("Can't reach the CMS server."))).toEqual({ code: 'no-answer', message: "Can't reach the CMS server." })
  })
})

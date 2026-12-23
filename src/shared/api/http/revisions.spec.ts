import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpRevisions } from './revisions'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, revisions: httpRevisions(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('HTTP revisions (spec 021)', () => {
  it('reads the live revision and the running publish from GET /api/revisions/live, field for field', async () => {
    const { revisions } = setup({ 'GET /api/revisions/live': { json: { live: fx.revisionJson, running: fx.runningRevisionJson } } })
    await expect(revisions.live()).resolves.toEqual({ live: fx.revisionJson, running: fx.runningRevisionJson })
  })

  it('reads "nothing published" and "nothing running" as null', async () => {
    const { revisions } = setup({ 'GET /api/revisions/live': { json: { live: null, running: null } } })
    await expect(revisions.live()).resolves.toEqual({ live: null, running: null })
  })

  it('keeps a stored warning and a missing summary', async () => {
    const live = { ...fx.revisionJson, summary: null, warnings: [{ code: 'CDN_PURGE_FAILED', message: 'The CDN cache could not be cleared: timeout' }] }
    const { revisions } = setup({ 'GET /api/revisions/live': { json: { live, running: null } } })
    await expect(revisions.live()).resolves.toEqual({ live, running: null })
  })

  it('publishes with POST /api/revisions and returns the new revision (201)', async () => {
    const { revisions } = setup({ 'POST /api/revisions': { status: 201, json: fx.revisionJson } })
    await expect(revisions.publish()).resolves.toEqual(fx.revisionJson)
  })

  it('sends the publish with the session cookie only: no body, no Content-Type, no Authorization (AC10)', async () => {
    const { fake, revisions } = setup({ 'POST /api/revisions': { status: 201, json: fx.revisionJson } })
    await revisions.publish()
    const sent = fake.only()
    expect(sent.body).toBeUndefined()
    expect(sent.credentials).toBe('include')
    expect(Object.keys(sent.headers)).not.toContain('authorization')
    expect(Object.keys(sent.headers)).not.toContain('content-type')
  })

  it('passes a refusal on with its status, code, details and message (422 MISSING_FILES)', async () => {
    const details = {
      revision: 4,
      missing: [{ path: 'static/packs/p1/manifest.json', kind: 'lang-pack', langCode: 'es', appId: 'ftm::es', engine: 'ftm', packId: 'p1' }],
    }
    const message = 'Files are missing. Re-upload the pack in the Library.'
    const { revisions } = setup({ 'POST /api/revisions': { status: 422, json: fx.errorJson('MISSING_FILES', message, details) } })
    const error: unknown = await revisions.publish().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, code: 'MISSING_FILES', details, message, issues: [] })
  })

  it('passes a running publish on (409 PUBLISH_RUNNING)', async () => {
    const details = { number: 5, startedBy: 'other@curiouslearning.org', startedAt: fx.T, releasesAt: fx.T }
    const { revisions } = setup({
      'POST /api/revisions': { status: 409, json: fx.errorJson('PUBLISH_RUNNING', 'A publish is already running', details) },
    })
    await expect(revisions.publish()).rejects.toMatchObject({ status: 409, code: 'PUBLISH_RUNNING', details })
  })

  it('reads a revision sent without rollbackOf (the API before spec 036) as not a rollback', async () => {
    const { rollbackOf: _, ...older } = fx.revisionJson
    const { revisions } = setup({ 'GET /api/revisions/live': { json: { live: older, running: null } } })
    await expect(revisions.live()).resolves.toMatchObject({ live: { number: 4, rollbackOf: null } })
  })
})

describe('HTTP revisions: preview, history and rollback (spec 025)', () => {
  it('reads the preview from GET /api/revisions/preview, field for field', async () => {
    const { revisions } = setup({ 'GET /api/revisions/preview': { json: fx.revisionPreviewJson } })
    await expect(revisions.preview()).resolves.toEqual(fx.revisionPreviewJson)
  })

  it('reads the drop reason of a language whose language manifest is in Development (Git Issue 122)', async () => {
    const [dropped, ...rest] = fx.revisionPreviewJson.changes
    const json = { ...fx.revisionPreviewJson, changes: [{ ...dropped, reason: 'manifest-in-development' }, ...rest] }
    const { revisions } = setup({ 'GET /api/revisions/preview': { json } })
    expect((await revisions.preview()).changes[0]?.reason).toBe('manifest-in-development')
  })

  it('reads a first-publish preview that compares with no revision', async () => {
    const first = { ...fx.revisionPreviewJson, comparedTo: null, problems: [] }
    const { revisions } = setup({ 'GET /api/revisions/preview': { json: first } })
    await expect(revisions.preview()).resolves.toEqual(first)
  })

  it('keeps an unknown problem code by its code', async () => {
    const odd = { ...fx.revisionPreviewJson, problems: [{ langCode: 'es', appId: 'a::es', problem: { code: 'new-problem', extra: 1 } }] }
    const { revisions } = setup({ 'GET /api/revisions/preview': { json: odd } })
    await expect(revisions.preview()).resolves.toMatchObject({ problems: [{ langCode: 'es', appId: 'a::es', problem: { code: 'other', sent: 'new-problem' } }] })
  })

  it('reads a history page from GET /api/revisions with limit and offset', async () => {
    const { fake, revisions } = setup({ 'GET /api/revisions': { json: fx.revisionListJson } })
    await expect(revisions.list({ limit: 20, offset: 40 })).resolves.toEqual(fx.revisionListJson)
    expect(new URL(fake.only().url, 'https://x').search).toBe('?limit=20&offset=40')
  })

  it('reads one revision from GET /api/revisions/{number}, and asks for its JSON with include=json', async () => {
    const { fake, revisions } = setup({ 'GET /api/revisions/4': { json: fx.revisionDetailJson } })
    await expect(revisions.get(4, { json: true })).resolves.toEqual(fx.revisionDetailJson)
    expect(new URL(fake.only().url, 'https://x').search).toBe('?include=json')
  })

  it('reads one revision without its JSON by default', async () => {
    const plain = { ...fx.revisionDetailJson, files: fx.revisionDetailJson.files.map(({ path }) => ({ path })) }
    const { fake, revisions } = setup({ 'GET /api/revisions/4': { json: plain } })
    await expect(revisions.get(4)).resolves.toEqual(plain)
    expect(new URL(fake.only().url, 'https://x').search).toBe('')
  })

  it('rolls back with POST /api/revisions/{number}/rollback and returns the new revision with its warnings (201)', async () => {
    const { revisions } = setup({ 'POST /api/revisions/4/rollback': { status: 201, json: fx.rollbackRevisionJson } })
    await expect(revisions.rollback(4)).resolves.toEqual(fx.rollbackRevisionJson)
  })

  it('sends the rollback with the session cookie only: no body, no Content-Type, no Authorization', async () => {
    const { fake, revisions } = setup({ 'POST /api/revisions/4/rollback': { status: 201, json: fx.rollbackRevisionJson } })
    await revisions.rollback(4)
    const sent = fake.only()
    expect(sent.body).toBeUndefined()
    expect(sent.credentials).toBe('include')
    expect(Object.keys(sent.headers)).not.toContain('authorization')
    expect(Object.keys(sent.headers)).not.toContain('content-type')
  })

  it('passes a rollback refusal on with its status, code and details (409 ROLLBACK_TARGET_NOT_PUBLISHED)', async () => {
    const details = { number: 2, state: 'failed' }
    const { revisions } = setup({
      'POST /api/revisions/2/rollback': { status: 409, json: fx.errorJson('ROLLBACK_TARGET_NOT_PUBLISHED', 'Revision 2 was not published', details) },
    })
    await expect(revisions.rollback(2)).rejects.toMatchObject({ status: 409, code: 'ROLLBACK_TARGET_NOT_PUBLISHED', details })
  })
})

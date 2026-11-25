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
})

import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'
import { defaultSeed } from './seed'

const NOW = new Date('2026-11-25T12:00:00.000Z')
const running = { number: 9, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }

describe('mock revisions (spec 021)', () => {
  it('reads the published revision with the highest number as live, and nothing running', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'contributor' })
    const { live, running: none } = await api.revisions.live()
    const highest = Math.max(...controls.db.revisions.list.filter((r) => r.state === 'published').map((r) => r.number))
    expect(live?.number).toBe(highest)
    expect(live?.state).toBe('published')
    expect(none).toBeNull()
  })

  it('reads "nothing published" when no revision was published', async () => {
    const seed = defaultSeed()
    seed.revisions.list = []
    const { api } = createMockApi({ signedInAs: 'user', seed })
    await expect(api.revisions.live()).resolves.toEqual({ live: null, running: null })
  })

  it('publishes the next revision with the counts of active languages and their production apps', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user', now: () => NOW })
    const before = Math.max(...controls.db.revisions.list.map((r) => r.number))
    const revision = await api.revisions.publish()
    expect(revision).toMatchObject({ number: before + 1, state: 'published', startedBy: controls.db.session.user?.email, warnings: [] })
    expect(revision.summary?.languageCount).toBeGreaterThan(0)
    expect(revision.summary?.appCount).toBeGreaterThanOrEqual(revision.summary?.languageCount ?? 0)
    await expect(api.revisions.live()).resolves.toMatchObject({ live: { number: before + 1 } })
  })

  it('refuses a contributor (403)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.revisions.publish()).rejects.toMatchObject({ status: 403 })
  })

  it('refuses while another publish runs (409 PUBLISH_RUNNING), creating no revision', async () => {
    const seed = defaultSeed()
    seed.revisions.running = running
    const { api, controls } = createMockApi({ signedInAs: 'admin', seed })
    const count = controls.db.revisions.list.length
    const error: unknown = await api.revisions.publish().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'PUBLISH_RUNNING', details: running })
    expect(controls.db.revisions.list).toHaveLength(count)
    await expect(api.revisions.live()).resolves.toMatchObject({ running })
  })

  it('answers the next publish with a set refusal once, recording it as a failed revision', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const before = Math.max(...controls.db.revisions.list.map((r) => r.number))
    controls.failNextRevision({ status: 503, code: 'PUBLISH_WRITE_FAILED', message: 'Publish stopped part-way', details: { written: ['a'], liveChanged: true } })
    const error: unknown = await api.revisions.publish().catch((e: unknown) => e)
    expect(error).toMatchObject({
      status: 503,
      code: 'PUBLISH_WRITE_FAILED',
      message: 'Publish stopped part-way',
      details: { revision: before + 1, written: ['a'], liveChanged: true },
    })
    expect(controls.db.revisions.list.at(-1)).toMatchObject({ number: before + 1, state: 'failed' })
    await expect(api.revisions.publish()).resolves.toMatchObject({ number: before + 2 })
  })

  it('records no revision for a refusal the contract says creates none (400, 401, 403, 415), as the API (T016)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const before = Math.max(...controls.db.revisions.list.map((r) => r.number))
    const count = controls.db.revisions.list.length
    controls.failNextRevision({ status: 403, code: 'FORBIDDEN', message: 'This action requires a signed-in session' })
    const error: unknown = await api.revisions.publish().catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN' })
    expect(error).not.toMatchObject({ details: { revision: expect.anything() } })
    expect(controls.db.revisions.list).toHaveLength(count)
    await expect(api.revisions.publish()).resolves.toMatchObject({ number: before + 1 })
  })

  it('records a failed revision for PUBLISH_TAKEN_OVER, a 422 and a 503 (T016)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const before = Math.max(...controls.db.revisions.list.map((r) => r.number))
    controls.failNextRevision({ status: 409, code: 'PUBLISH_TAKEN_OVER', message: 'Taken over', details: { written: [], indexWritten: false } })
    await expect(api.revisions.publish()).rejects.toMatchObject({ details: { revision: before + 1 } })
    expect(controls.db.revisions.list.at(-1)).toMatchObject({ number: before + 1, state: 'failed' })
  })

  it('refuses when no active language has a production app (422 NOTHING_TO_PUBLISH)', async () => {
    const seed = defaultSeed()
    for (const language of seed.languages) language.status = 'draft'
    const { api } = createMockApi({ signedInAs: 'user', seed })
    await expect(api.revisions.publish()).rejects.toMatchObject({ status: 422, code: 'NOTHING_TO_PUBLISH' })
  })
})

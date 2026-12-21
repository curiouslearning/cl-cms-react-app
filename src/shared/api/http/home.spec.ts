import { homeSummaryJson } from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpHome } from './home'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, home: httpHome(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('HTTP home summary (Git Issue 111)', () => {
  it('reads the summary from GET /api/home/summary, field for field, failed parts and null parts included', async () => {
    const { home, fake } = setup({ 'GET /api/home/summary': { json: homeSummaryJson } })
    await expect(home.summary()).resolves.toEqual(homeSummaryJson)
    expect(fake.calls.map((c) => [c.method, c.path])).toEqual([['GET', '/api/home/summary']])
  })

  it('reads the drop reason of a language whose language manifest is in Development (Git Issue 122)', async () => {
    const pending = { comparedTo: null, summary: { languageCount: 0, appCount: 0 }, anythingToPublish: true, changes: [{ langCode: 'sw', change: 'dropped', reason: 'manifest-in-development', apps: 1 }] }
    const json = { ...homeSummaryJson, publish: { ...homeSummaryJson.publish, pending } }
    const { home } = setup({ 'GET /api/home/summary': { json } })
    expect((await home.summary()).publish.pending?.changes[0]?.reason).toBe('manifest-in-development')
  })

  it('reads an unavailable preview and nothing live', async () => {
    const json = {
      ...homeSummaryJson,
      publish: { live: null, running: { number: 42, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z' }, pending: null, pendingError: { code: 'V2_INVALID_FILE', message: 'A file is invalid.' } },
    }
    const { home } = setup({ 'GET /api/home/summary': { json } })
    await expect(home.summary()).resolves.toEqual(json)
  })

  it('keeps an app problem code it does not know, so a new API code never breaks the page', async () => {
    const [first] = homeSummaryJson.attention.appProblems
    const json = { ...homeSummaryJson, attention: { ...homeSummaryJson.attention, appProblems: [{ ...first, problems: [{ code: 'future-thing', extra: 1 }] }] } }
    const { home } = setup({ 'GET /api/home/summary': { json } })
    const summary = await home.summary()
    expect(summary.attention.appProblems[0]?.problems).toEqual([{ code: 'other', unknownCode: 'future-thing' }])
  })

  it('rejects a malformed answer', async () => {
    const [english] = homeSummaryJson.languages
    const { home } = setup({ 'GET /api/home/summary': { json: { ...homeSummaryJson, languages: [{ ...english, failed: ['audio'] }] } } })
    await expect(home.summary()).rejects.toThrow()
  })

  it('passes an API error on', async () => {
    const { home } = setup({ 'GET /api/home/summary': { status: 500, json: { error: { code: 'INTERNAL', message: 'Boom' } } } })
    await expect(home.summary()).rejects.toBeInstanceOf(ApiError)
  })
})

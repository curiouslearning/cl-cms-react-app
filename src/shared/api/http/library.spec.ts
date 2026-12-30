import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpLibrary } from './library'
import { createTransport } from './transport'

const ID = fx.wordJson.id
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = 'https://api.test') => {
  const fake = fakeFetch(routes)
  return { fake, library: httpLibrary(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}

/** The contract's example (§2). */
const summaryJson = {
  languageCode: 'sw',
  counts: {
    grapheme: { total: 30, missingAudio: 4 },
    phoneme: { total: 28, missingAudio: 2 },
    syllable: { total: 0, missingAudio: 0 },
    word: { total: 512, missingAudio: 37 },
    sentence: { total: 12, missingAudio: 12 },
  },
  latestSnapshotId: 'sw-2026-11-06.2',
}

const assetJson = {
  id: ID,
  key: 'sw.word.kitabu',
  type: 'word',
  languageCode: 'sw',
  text: 'kitabu',
  gloss: 'book',
  pronunciation: 'k i t a b u',
  tags: [],
  audioState: 'linked',
  audioUrl: `/api/words/${ID}/audio`,
  soundsWithAudio: null,
  soundsTotal: null,
  usedByApps: [],
  createdAt: fx.T,
  updatedAt: fx.T,
}

const snapshotJson = {
  id: 'sw-2026-11-06.2',
  languageCode: 'sw',
  day: '2026-11-06',
  n: 2,
  digest: 'a'.repeat(64),
  assetCount: 1,
  counts: { grapheme: 0, phoneme: 0, syllable: 0, word: 1, sentence: 0 },
  createdAt: fx.T,
  createdBy: 'ed@curiouslearning.org',
}
const itemJson = { assetId: ID, type: 'word', key: 'sw.word.kitabu', text: 'kitabu', contentFingerprint: 'b'.repeat(64), audioFingerprint: null }

describe('HTTP library (contract §2, §3)', () => {
  it('reads the summary with GET /api/library/summary?language=', async () => {
    const { fake, library } = setup({ 'GET /api/library/summary': { json: summaryJson } })
    await expect(library.summary('sw')).resolves.toEqual(summaryJson)
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/library/summary', query: { language: 'sw' }, credentials: 'include' })
  })

  it('reads a null latestSnapshotId', async () => {
    const { library } = setup({ 'GET /api/library/summary': { json: { ...summaryJson, latestSnapshotId: null } } })
    expect((await library.summary('sw')).latestSnapshotId).toBeNull()
  })

  it('lists with GET /api/library/assets, sending only the values that are set', async () => {
    const { fake, library } = setup({ 'GET /api/library/assets': { json: { items: [assetJson], total: 512, limit: 50, offset: 0 } } })
    const page = await library.assets({ language: 'sw', type: 'word' })
    expect(page).toMatchObject({ total: 512, limit: 50, offset: 0 })
    expect(page.items[0]?.audioUrl).toBe(`https://api.test/api/words/${ID}/audio?v=${encodeURIComponent(fx.T)}`)
    await library.assets({ language: 'sw', type: 'word', q: 'kit', audio: 'missing', mediaDrafts: 'pending', review: 'aiChecked', usedBy: 'none', limit: 50, offset: 100, tag: 'a', sort: 'updatedAt' })
    await library.assets({ language: 'sw', type: 'word', q: '' })
    // The page size is always sent, so a server default that changes cannot change the page arithmetic (T028).
    expect(fake.calls.map((c) => c.query)).toEqual([
      { language: 'sw', type: 'word', limit: '50' },
      { language: 'sw', type: 'word', q: 'kit', tag: 'a', audio: 'missing', mediaDrafts: 'pending', review: 'aiChecked', usedBy: 'none', sort: 'updatedAt', limit: '50', offset: '100' },
      { language: 'sw', type: 'word', limit: '50' },
    ])
  })

  it('passes a 400 on an unknown usedBy app (VALIDATION_ERROR) and 404 on an unknown asset', async () => {
    const { library } = setup({
      'GET /api/library/assets': { status: 400, json: fx.errorJson('VALIDATION_ERROR', 'Request validation failed', [{ path: ['usedBy'], message: 'Unknown app' }]) },
      [`GET /api/library/assets/${ID}`]: { status: 404, json: fx.errorJson('NOT_FOUND', 'Asset not found') },
    })
    await expect(library.assets({ language: 'sw', type: 'word', usedBy: 'zzz' })).rejects.toMatchObject({ status: 400, message: expect.stringContaining('usedBy') })
    await expect(library.asset(ID)).rejects.toEqual(new ApiError('Asset not found', 404))
  })

  it('reads one asset with GET /api/library/assets/{id} (detail and usedBy)', async () => {
    const detail = {
      ...assetJson,
      detail: { type: 'word', segments: [] },
      usedBy: [{ appId: 'a1', appName: 'FTM', contents: [{ contentId: 'c1', contentName: 'English', langCode: 'en', active: true, references: [{ path: '/a', type: 'word', id: ID }] }] }],
    }
    const { library } = setup({ [`GET /api/library/assets/${ID}`]: { json: detail } })
    const asset = await library.asset(ID)
    expect(asset.detail).toEqual({ type: 'word', segments: [] })
    expect(asset.usedBy[0]?.contents[0]?.references).toEqual([{ path: '/a', type: 'word', id: ID }])
  })

  it('accepts and discards a media draft with POST /api/library/media-drafts/{id}/accept|discard (Git Issue 83)', async () => {
    const draft = {
      id: 'd1',
      assetId: ID,
      assetType: 'word',
      field: 'audio',
      soundId: null,
      contentType: 'audio/mpeg',
      bytes: 10,
      status: 'accepted',
      createdAt: fx.T,
      createdBy: 'ai@curiouslearning.org',
      reviewedBy: 'ed@curiouslearning.org',
      reviewedAt: fx.T,
      fileUrl: '/api/library/media-drafts/d1/file',
    }
    const { fake, library } = setup({
      'POST /api/library/media-drafts/d1/accept': { json: draft },
      'POST /api/library/media-drafts/d2/discard': { json: { ...draft, id: 'd2', status: 'discarded' } },
    })
    expect((await library.acceptMediaDraft('d1')).status).toBe('accepted')
    expect((await library.discardMediaDraft('d2')).status).toBe('discarded')
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /api/library/media-drafts/d1/accept', 'POST /api/library/media-drafts/d2/discard'])
  })

  it('reads the reviews of an item, and adds one to it or to a recording, sending only what is set (Git Issue 40)', async () => {
    const entry = { id: 'r1', assetId: ID, audioVersionId: null, state: 'problemFound', comment: 'echo', via: 'session', createdAt: fx.T, createdBy: 'ed@example.org' }
    const { fake, library } = setup({
      [`GET /api/library/assets/${ID}/reviews`]: { json: { items: [entry], total: 1, limit: 200, offset: 0 } },
      [`POST /api/library/assets/${ID}/reviews`]: { status: 201, json: entry },
      'POST /api/library/audio-versions/v1/reviews': { status: 201, json: { ...entry, audioVersionId: 'v1' } },
    })
    await expect(library.reviews(ID)).resolves.toEqual({ items: [entry], total: 1, limit: 200, offset: 0 })
    await expect(library.addReview(ID, { state: 'problemFound', comment: 'echo', contentMarker: 'm1' })).resolves.toEqual(entry)
    await expect(library.addRecordingReview('v1', { comment: 'echo' })).resolves.toMatchObject({ audioVersionId: 'v1' })
    expect(fake.calls.map((c) => c.body)).toEqual([undefined, { state: 'problemFound', comment: 'echo', contentMarker: 'm1' }, { comment: 'echo' }])
  })

  it('reads usages whose reference kind the client does not know, and keeps it as sent (T028)', async () => {
    const used = { appId: 'a1', appName: 'FTM', contentId: 'c1', contentName: 'English', langCode: 'en', contentVersionId: 'v1', schemaRevision: 2, schemaVersion: '3.0.0', active: true, references: [{ path: '/a', type: 'syllable', id: 'x' }] }
    const { library } = setup({ [`GET /api/library/assets/${ID}/usages`]: { json: [used] } })
    await expect(library.usages(ID)).resolves.toEqual([used])
  })

  it('reads usages with GET /api/library/assets/{id}/usages', async () => {
    const { fake, library } = setup({ [`GET /api/library/assets/${ID}/usages`]: { json: [] } })
    await expect(library.usages(ID)).resolves.toEqual([])
    expect(fake.only().path).toBe(`/api/library/assets/${ID}/usages`)
  })

  it('reads a snapshot whose createdBy is null, as sent to contributors (T028)', async () => {
    const { library } = setup({ 'GET /api/library/snapshots/latest': { json: { ...snapshotJson, createdBy: null, items: [itemJson] } } })
    expect((await library.latestSnapshot('sw')).createdBy).toBeNull()
  })

  it('creates a snapshot with POST {languageCode}: 201 is new (unchanged false), 200 is the latest (unchanged true)', async () => {
    const { fake, library } = setup({
      'POST /api/library/snapshots': [
        { status: 201, json: { ...snapshotJson, items: [itemJson], unchanged: false } },
        { status: 200, json: { ...snapshotJson, items: [itemJson], unchanged: true } },
        { status: 400, json: fx.errorJson('VALIDATION_ERROR', 'Unknown language') },
        { status: 403, json: fx.errorJson('FORBIDDEN', 'Read-only access') },
      ],
    })
    expect(await library.createSnapshot('sw')).toMatchObject({ id: 'sw-2026-11-06.2', unchanged: false, items: [itemJson] })
    expect(await library.createSnapshot('sw')).toMatchObject({ unchanged: true })
    await expect(library.createSnapshot('xx')).rejects.toMatchObject({ status: 400 })
    await expect(library.createSnapshot('sw')).rejects.toMatchObject({ status: 403 })
    expect(fake.calls[0]?.body).toEqual({ languageCode: 'sw' })
  })

  it('reads the recording worklist of a language, sending only the values that are set (Git Issue 41)', async () => {
    const { fake, library } = setup({ 'GET /api/languages/sw/worklist': { json: fx.recordingWorklistJson } })
    await expect(library.worklist('sw')).resolves.toEqual(fx.recordingWorklistJson)
    await library.worklist('sw', { type: 'grapheme', neededBy: 'any', offset: 50 })
    expect(fake.calls.map((c) => c.query)).toEqual([{ limit: '50' }, { type: 'grapheme', neededBy: 'any', limit: '50', offset: '50' }])
  })

  it('reads a worklist of an API without `toCreate` as nothing to create, so the page outlives an API rollback (Git Issue 41)', async () => {
    const { toCreate: _toCreate, ...older } = fx.recordingWorklistJson
    const { library } = setup({ 'GET /api/languages/sw/worklist': { json: older } })
    await expect(library.worklist('sw')).resolves.toEqual({ ...older, toCreate: [] })
  })

  it('reports a snapshot answer without the unchanged flag as unexpected', async () => {
    const { library } = setup({ 'POST /api/library/snapshots': { status: 201, json: { ...snapshotJson, items: [] } } })
    await expect(library.createSnapshot('sw')).rejects.toThrow('$.unchanged')
  })

  it('reads the latest, one by id and the list (newest first, paged) of snapshots; 404 when none', async () => {
    const { fake, library } = setup({
      'GET /api/library/snapshots/latest': [{ json: { ...snapshotJson, items: [itemJson] } }, { status: 404, json: fx.errorJson('NOT_FOUND', 'No snapshot yet') }],
      'GET /api/library/snapshots/sw-2026-11-06.2': { json: { ...snapshotJson, items: [] } },
      'GET /api/library/snapshots': { json: { items: [snapshotJson], total: 1, limit: 10, offset: 0 } },
    })
    expect((await library.latestSnapshot('sw')).items).toEqual([itemJson])
    await expect(library.latestSnapshot('sw')).rejects.toMatchObject({ status: 404 })
    expect((await library.snapshot('sw-2026-11-06.2')).id).toBe('sw-2026-11-06.2')
    expect(await library.snapshots('sw', { limit: 10 })).toEqual({ items: [snapshotJson], total: 1, limit: 10, offset: 0 })
    await library.snapshots('sw')
    expect(fake.calls.filter((c) => c.path === '/api/library/snapshots').map((c) => c.query)).toEqual([{ language: 'sw', limit: '10' }, { language: 'sw' }])
  })
})

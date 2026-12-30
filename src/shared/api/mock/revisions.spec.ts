import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'
import { defaultSeed } from './seed'

const NOW = new Date('2026-11-25T12:00:00.000Z')
const zip = () => new File([new Uint8Array(64)], 'pack.zip', { type: 'application/zip' })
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

  it("publishes the next revision with the counts of the active languages and the games their language manifests ship", async () => {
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

describe('mock revisions: preview, history and rollback (spec 025)', () => {
  it('previews the changes against the live revision: languages and apps added (seed revision 3)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const preview = await api.revisions.preview()
    expect(preview.comparedTo).toEqual({ number: 3, rollbackOf: null })
    expect(preview.anythingToPublish).toBe(true)
    expect(preview.summary).toEqual({ languageCount: 3, appCount: 6 })
    // Git Issue 148: the language manifests' games that ship. English's lists The Lost Kite and The Big Tree too;
    // Swahili's ships only Feed The Monster, as revision 3 did (its Word Garden "The Fox" has no icon).
    expect(preview.changes.map((c) => [c.langCode, c.change])).toEqual([
      ['en', 'changed'],
      ['haitian-creole', 'added'],
    ])
    expect(preview.changes[0]?.apps.map((a) => [a.appId, a.change])).toEqual([
      ['story-reader:lost-kite::en', 'added'],
      ['word-garden:big-tree::en', 'added'],
    ])
    expect(preview.problems).toEqual([])
  })

  it('says there is nothing to publish right after a publish', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await api.revisions.publish()
    await expect(api.revisions.preview()).resolves.toMatchObject({ anythingToPublish: false, changes: [] })
  })

  it('lists a dropped language with its reason (retired: not-active)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await api.revisions.publish()
    const sw = controls.db.languages.find((l) => l.code === 'sw')
    if (sw) sw.status = 'retired'
    const preview = await api.revisions.preview()
    expect(preview.changes).toEqual([
      expect.objectContaining({ langCode: 'sw', change: 'dropped', reason: 'not-active', apps: expect.arrayContaining([expect.objectContaining({ change: 'dropped' })]) }),
    ])
  })

  it('skips a language whose language manifest is in Development, and makes the published QA ones Production (Git Issue 122)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const manifests = await api.gameManifests.list()
    const english = controls.db.gameManifests.find((m) => m.langCode === 'en' && m.purpose === 'language')
    if (english) english.state = 'development'
    const preview = await api.revisions.preview()
    expect(preview.changes.find((c) => c.langCode === 'en')).toMatchObject({ change: 'dropped', reason: 'manifest-in-development' })
    expect(manifests.find((m) => m.langCode === 'haitian-creole')?.state).toBe('qa')
    await api.revisions.publish()
    const after = Object.fromEntries((await api.gameManifests.list()).map((m) => [m.langCode, m.state]))
    expect(after).toMatchObject({ en: 'development', 'haitian-creole': 'production', hi: 'development' })
    const live = await api.revisions.live()
    const files = controls.db.revisions.files[String(live.live?.number)] ?? []
    expect(new Set(files.map((f) => f.langCode))).toEqual(new Set(['haitian-creole', 'sw']))
  })

  it('makes live the versions the language manifests pin, not the newest: a new upload once a pin moves to it (Git Issue 148)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const { item } = await api.uploads.uploadEngine({ engineSlug: 'feed-the-monster', file: zip(), versionNotes: '', meta: null })
    await api.revisions.publish()
    expect(controls.db.revisions.liveItemIds).toContain('item-002')
    expect(controls.db.revisions.liveItemIds).not.toContain(item.id)
    await expect(api.content.deleteVersion(item.id)).resolves.toEqual({ kind: 'deleted' })
    const { item: next } = await api.uploads.uploadEngine({ engineSlug: 'feed-the-monster', file: zip(), versionNotes: '', meta: null })
    const english = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!english) throw new Error('no English manifest')
    await api.gameManifests.pin(english.id, 'feed-the-monster', 'engine', next.id, english.version)
    await api.revisions.publish()
    // English ships the new version; Haitian Creole and Swahili still ship v2.
    expect(controls.db.revisions.liveItemIds).toEqual(expect.arrayContaining([next.id, 'item-002']))
  })

  it('ships no game that is switched off or has a problem (Git Issue 148)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!english) throw new Error('no English manifest')
    await api.gameManifests.changeEntry(english.id, 'feed-the-monster', { enabled: false }, english.version)
    const revision = await api.revisions.publish()
    const files = controls.db.revisions.files[String(revision.number)] ?? []
    expect(files.filter((f) => f.langCode === 'en').map((f) => f.appId)).toEqual(['story-reader:lost-kite::en', 'word-garden:big-tree::en', 'word-garden:the-fox::en'])
    // Swahili's Word Garden "The Fox" has no icon, a problem: only Feed The Monster ships.
    expect(files.filter((f) => f.langCode === 'sw').map((f) => f.appId)).toEqual(['feed-the-monster::sw'])
  })

  it('compares with no revision before the first publish', async () => {
    const seed = defaultSeed()
    seed.revisions.list = []
    const { api } = createMockApi({ signedInAs: 'user', seed })
    const preview = await api.revisions.preview()
    expect(preview.comparedTo).toBeNull()
    expect(preview.changes.every((c) => c.change === 'added')).toBe(true)
  })

  it('answers a staged preview instead of the computed one', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const staged = { comparedTo: null, summary: { languageCount: 0, appCount: 0 }, anythingToPublish: false, changes: [], problems: [] }
    controls.setPreview(staged)
    await expect(api.revisions.preview()).resolves.toEqual(staged)
  })

  it('lists the history newest first, a page at a time, with a failed attempt\'s error', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const first = await api.revisions.list({ limit: 2, offset: 0 })
    expect(first).toMatchObject({ total: 3, limit: 2, offset: 0 })
    expect(first.items.map((r) => r.number)).toEqual([3, 2])
    expect(first.items[1]?.error).toEqual({ code: 'MISSING_FILES', message: expect.any(String) })
    const next = await api.revisions.list({ limit: 2, offset: 2 })
    expect(next.items.map((r) => r.number)).toEqual([1])
  })

  it('reads one revision with its files; only an admin gets the JSON (403 otherwise); 404 for an unknown number', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const detail = await api.revisions.get(3)
    expect(detail.files.map((f) => f.path)).toEqual(['static/v2/languages/en.json', 'static/v2/languages/sw.json', 'static/v2/index.json'])
    expect(detail.files[0]).not.toHaveProperty('json')
    await expect(api.revisions.get(3, { json: true })).rejects.toMatchObject({ status: 403 })
    await expect(api.revisions.get(99)).rejects.toMatchObject({ status: 404 })
    controls.signInAs('admin')
    const withJson = await api.revisions.get(3, { json: true })
    expect(withJson.files[0]).toHaveProperty('json')
  })

  it('rolls back to an older revision as a new revision with rollbackOf and its counts, and previews against it', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const revision = await api.revisions.rollback(1)
    expect(revision).toMatchObject({ number: 4, state: 'published', rollbackOf: 1, summary: { languageCount: 1, appCount: 1 }, warnings: [] })
    await expect(api.revisions.live()).resolves.toMatchObject({ live: { number: 4, rollbackOf: 1 } })
    await expect(api.revisions.preview()).resolves.toMatchObject({ comparedTo: { number: 4, rollbackOf: 1 } })
  })

  it("makes the target's versions live again on rollback, as the API's live-revision check does (T021)", async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await api.revisions.rollback(1)
    // Revision 1 used Feed The Monster's engine v1 (item-001) and its English v1 (item-003) only.
    expect([...controls.db.revisions.liveItemIds].sort()).toEqual(['item-001', 'item-003'])
    await expect(api.content.deleteVersion('item-001')).rejects.toMatchObject({ code: 'VERSION_IS_LIVE', details: { liveRevision: 4 } })
    // Word Garden's engine (item-008) was live in revision 3 only: no longer live after the rollback.
    await expect(api.content.deleteVersion('item-008')).resolves.toEqual({ kind: 'deleted' })
  })

  it('rolls back to a revision after one of its versions was deleted, without naming the deleted version as live (T021)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await api.revisions.publish()
    await api.content.deleteVersion('item-001')
    await api.revisions.rollback(3)
    expect(controls.db.revisions.liveItemIds).not.toContain('item-001')
    expect(controls.db.revisions.liveItemIds).toContain('item-008')
  })

  it('warns when a rollback restores a language that is not active now', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const en = controls.db.languages.find((l) => l.code === 'en')
    if (en) en.status = 'retired'
    const revision = await api.revisions.rollback(1)
    expect(revision.warnings).toEqual([expect.objectContaining({ code: 'RESTORED_INACTIVE_LANGUAGE', langCode: 'en' })])
  })

  it.each([
    [99, 404, 'NOT_FOUND'],
    [2, 409, 'ROLLBACK_TARGET_NOT_PUBLISHED'],
    [3, 409, 'ROLLBACK_TARGET_LIVE'],
  ])('refuses a rollback to %i (%i %s), creating no revision', async (n, status, code) => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const count = controls.db.revisions.list.length
    await expect(api.revisions.rollback(n)).rejects.toMatchObject({ status, code })
    expect(controls.db.revisions.list).toHaveLength(count)
  })

  it('refuses a rollback to a published revision whose files are not stored, as the API does (T017)', async () => {
    const seed = defaultSeed()
    delete seed.revisions.files['1']
    const { api } = createMockApi({ signedInAs: 'user', seed })
    await expect(api.revisions.rollback(1)).rejects.toMatchObject({ status: 409, code: 'ROLLBACK_TARGET_NOT_PUBLISHED' })
  })

  it('refuses a rollback while a publish runs, and to a contributor', async () => {
    const seed = defaultSeed()
    seed.revisions.running = running
    const { api, controls } = createMockApi({ signedInAs: 'user', seed })
    await expect(api.revisions.rollback(1)).rejects.toMatchObject({ status: 409, code: 'PUBLISH_RUNNING' })
    controls.signInAs('contributor')
    await expect(api.revisions.rollback(1)).rejects.toMatchObject({ status: 403 })
  })

  it('lists a running publish first in the history, as the API does, a page at a time (Git Issue 182)', async () => {
    const seed = defaultSeed()
    seed.revisions.running = running
    const { api } = createMockApi({ signedInAs: 'contributor', seed })
    const first = await api.revisions.list({ limit: 1, offset: 0 })
    expect(first.total).toBe(4)
    expect(first.items).toEqual([
      { number: 9, state: 'running', startedBy: running.startedBy, startedAt: running.startedAt, finishedAt: null, summary: null, warnings: [], rollbackOf: null, error: null },
    ])
    const rest = await api.revisions.list({ limit: 20, offset: 1 })
    expect(rest.items.map((r) => r.number)).toEqual([3, 2, 1])
  })

  it('rolls back to the live revision once an attempt was made after it, as the API does (Git Issue 182)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    controls.failNextRevision({ status: 503, code: 'PUBLISH_NOT_RECORDED', message: 'Not recorded.', details: {} })
    await expect(api.revisions.publish()).rejects.toMatchObject({ details: { revision: 4 } })
    await expect(api.revisions.rollback(3)).resolves.toMatchObject({ number: 5, state: 'published', rollbackOf: 3 })
    // Live now, with nothing attempted after it.
    await expect(api.revisions.rollback(5)).rejects.toMatchObject({ status: 409, code: 'ROLLBACK_TARGET_LIVE' })
  })

  it('refuses a rollback to the live revision as running, not as live, while a publish runs (Git Issue 182)', async () => {
    const seed = defaultSeed()
    seed.revisions.running = running
    const { api } = createMockApi({ signedInAs: 'user', seed })
    await expect(api.revisions.rollback(3)).rejects.toMatchObject({ status: 409, code: 'PUBLISH_RUNNING' })
  })

  it('answers a rollback with a set refusal, recording a failed revision with rollbackOf (422 MISSING_FILES)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const missing = [{ path: 'static/packs/p1/manifest.json', kind: 'lang-pack', langCode: 'en', appId: 'feed-the-monster::en', engine: 'feed-the-monster', packId: 'p1' }]
    controls.failNextRevision({ status: 422, code: 'MISSING_FILES', message: 'Files are missing.', details: { missing } })
    await expect(api.revisions.rollback(1)).rejects.toMatchObject({ status: 422, code: 'MISSING_FILES', details: { revision: 4, missing } })
    const page = await api.revisions.list({ limit: 1, offset: 0 })
    expect(page.items[0]).toMatchObject({ number: 4, state: 'failed', rollbackOf: 1, error: { code: 'MISSING_FILES' } })
  })

  it('fails the next preview or history read when told to', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    controls.failNextRevisionsRead('Preview down', 'preview')
    await expect(api.revisions.preview()).rejects.toMatchObject({ status: 500, message: 'Preview down' })
    await expect(api.revisions.preview()).resolves.toBeDefined()
    controls.failNextRevisionsRead('History down', 'list')
    await expect(api.revisions.list({ limit: 20, offset: 0 })).rejects.toMatchObject({ status: 500 })
  })
})

describe('mock provenance (Git Issue 58, as the API)', () => {
  it('records what a Publish was made from, by language, and lists the items only for one language', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user', now: () => NOW })
    const sent = (number: number) => controls.db.revisions.files[String(number)]?.find((a) => a.appId === 'feed-the-monster::en')?.itemIds ?? []
    // Published before provenance was recorded.
    expect((await api.content.provenance(sent(3)[1] ?? '')).published).toMatchObject({ revision: 3, live: true, languages: [{ langCode: 'en', record: null }] })
    const { number } = await api.revisions.publish()
    const engine = sent(number)[0] ?? ''
    const all = await api.content.provenance(engine)
    expect(all.published).toMatchObject({ revision: number, rollbackOf: null, live: true })
    expect(all.published?.languages.length).toBeGreaterThan(1)
    for (const language of all.published?.languages ?? []) expect(language.record?.assets).toBeNull()
    const one = (await api.content.provenance(engine, { langCode: 'en' })).published?.languages
    expect(one).toHaveLength(1)
    const record = one?.[0]?.record
    expect(record?.snapshotId).toBe('en-2026-11-25.1')
    await expect(api.library.snapshot('en-2026-11-25.1')).resolves.toMatchObject({ languageCode: 'en' })
    expect(record?.assets).toHaveLength(record?.assetsTotal ?? -1)
    // The seed's reviewed letters (a, b, c and d).
    expect(record?.reviewStates).toMatchObject({ aiChecked: 1, problemFound: 1 })
    await expect(api.content.provenance(engine, { revision: 2 })).rejects.toMatchObject({ status: 404 })
  })

  it('keeps the record when a rollback puts the revision back', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user', now: () => NOW })
    const first = await api.revisions.publish()
    await api.revisions.publish()
    const back = await api.revisions.rollback(first.number)
    const english = controls.db.revisions.files[String(first.number)]?.[0]?.itemIds[1] ?? ''
    expect((await api.content.provenance(english)).published).toMatchObject({
      revision: back.number,
      rollbackOf: first.number,
      languages: [{ record: { snapshotId: 'en-2026-11-25.1' } }],
    })
  })

  it("records an upload's checksum and its uploader's id and role; the seed's versions have neither", async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user', now: () => NOW })
    const item = await api.uploads.uploadLanguagePack({ engineSlug: 'feed-the-monster', langCode: 'sw', bookSlug: null, versionNotes: '', file: zip(), icon: new File(['png'], 'icon.png') })
    const me = controls.db.users.find((u) => u.email === controls.db.session.user?.email)
    await expect(api.content.provenance(item.id)).resolves.toEqual({
      origin: { uploadedAt: NOW.toISOString(), uploadedBy: { userId: me?.id, role: 'user' }, sha256: expect.stringMatching(/^[0-9a-f]{64}$/) },
      published: null,
    })
    const [seeded] = defaultSeed().items
    expect((await api.content.provenance(seeded?.id ?? '')).origin).toMatchObject({ uploadedBy: { role: null }, sha256: null })
    await expect(api.content.item('nope')).rejects.toMatchObject({ status: 404 })
  })
})

import type { CmsApi } from '../CmsApi'
import type { Definition } from '../types'
import { contentVersionFailureOf } from '../schemaErrors'
import { createMockApi, type MockControls } from './createMockApi'
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'
import { APP_SEED_IDS, seedIds, seedWithoutFtmDrafts } from './seed'
import { PREVIEW_SEED_IDS } from './seedApps'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const C = seedIds.grapheme('c')
const A = seedIds.grapheme('a')

/** Revision 2 (3.0.0): a title and a grapheme reference, nothing else (so FTM 2.1.0 documents don't fit it). */
const v3: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: {
    type: 'object',
    fields: [
      { key: 'title', required: true, node: { type: 'string', minLength: 1 } },
      { key: 'stone', required: false, node: { type: 'reference', to: ['grapheme'] } },
    ],
  },
  definitions: {},
}
const doc = (stone = C) => ({ title: 'Levels', stone: { type: 'grapheme', id: stone } })
const caught = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error)

async function setup(): Promise<{ api: CmsApi; controls: MockControls }> {
  // Without the seeded AI drafts (Git Issue 120): these tests add the drafts they are about.
  const mock = createMockApi({ signedInAs: 'admin', seed: seedWithoutFtmDrafts() })
  await mock.api.schemas.save(FTM, { definition: v3, baseRevision: 1 })
  return mock
}
/** Activates revision 2 behind the API (the activation endpoint is task T021). */
function activate2(controls: MockControls) {
  const app = controls.db.apps[0]
  const rev2 = controls.db.schemaVersions.find((v) => v.revision === 2)
  if (app && rev2) Object.assign(app, { activeRevision: 2, schema: rev2.compiled, schemaVersion: '3.0.0' })
}

describe('mock content versions (spec 013, contract v5 §8.3)', () => {
  it('writes a version for the target revision, keeping the served one for the active revision', async () => {
    const { api } = await setup()
    const written = await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2, basedOnVersionId: APP_SEED_IDS.ftmEnglishStarterVersion1 })
    expect(written.version).toMatchObject({ schemaRevision: 2, schemaVersion: '3.0.0', source: 'editor', basedOnVersionId: APP_SEED_IDS.ftmEnglishStarterVersion1, live: true, served: false, schemaOutdated: true, hasReferences: true })
    expect(written.data).toEqual(doc())
    const shown = await api.appContents.get(FTM, STARTER)
    expect(shown).toMatchObject({ schemaRevision: 1, schemaVersion: '2.1.0', schemaOutdated: false, publicStatus: 'served', version: { schemaRevision: 1, served: true } })
    expect(shown.data).toEqual(ftmEnglishStarter)
    expect(shown.versions.map((v) => [v.schemaRevision, v.active, v.schemaOutdated])).toEqual([
      [1, true, false],
      [2, false, true],
    ])
    await expect(api.appContents.get(FTM, STARTER, { schemaRevision: 2 })).resolves.toMatchObject({ version: { schemaRevision: 2 } })
    await expect(api.schemas.version(FTM, 2)).resolves.toMatchObject({ contentCount: 1, missingContentCount: 0 })
  })

  it('validates against the target revision and checks references (422 CONTENT_INVALID)', async () => {
    const { api, controls } = await setup()
    await expect(api.appContents.update(FTM, STARTER, { data: ftmEnglishStarter, schemaRevision: 2 })).rejects.toMatchObject({ status: 422, code: 'CONTENT_INVALID' })
    const wrong = (await caught(api.appContents.update(FTM, STARTER, { data: doc('10000000-0000-4000-8000-000000000999'), schemaRevision: 2 }))) as { issues: unknown }
    expect(wrong.issues).toEqual([{ path: '/stone', code: 'REFERENCE_NOT_FOUND', message: expect.any(String) }])
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(1)
  })

  it('refuses an unknown target revision or source version (422)', async () => {
    const { api } = await setup()
    expect(contentVersionFailureOf(await caught(api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 9 })))).toEqual({ kind: 'schema-revision-unknown', schemaRevision: 9 })
    expect(contentVersionFailureOf(await caught(api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2, basedOnVersionId: 'nope' })))).toEqual({ kind: 'content-version-unknown', contentVersionId: 'nope' })
    expect(contentVersionFailureOf(await caught(api.appContents.create(FTM, { name: 'N', langCode: 'en', data: doc(), schemaRevision: 9 })))).toEqual({ kind: 'schema-revision-unknown', schemaRevision: 9 })
  })

  it('renames without a version; a language change writes one from the target’s live version (PATCH rules)', async () => {
    const { api, controls } = await setup()
    await api.appContents.update(FTM, STARTER, { name: 'Renamed' })
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(1)
    await expect(api.appContents.update(FTM, STARTER, { schemaRevision: 2 })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect(contentVersionFailureOf(await caught(api.appContents.update(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })))).toEqual({ kind: 'content-version-missing', schemaRevision: 2 })
    const moved = await api.appContents.update(FTM, STARTER, { langCode: 'sw' })
    expect(moved).toMatchObject({ langCode: 'sw', version: { schemaRevision: 1 } })
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(2)
  })

  it('flags another live version’s references in the old language after a language change (wrong-language, §9)', async () => {
    const { api } = await setup()
    await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    await api.appContents.update(FTM, STARTER, { langCode: 'sw', schemaRevision: 1 })
    const v2 = await api.appContents.get(FTM, STARTER, { schemaRevision: 2 })
    expect(v2.outdatedReferences).toEqual([{ path: '/stone', type: 'grapheme', id: C, reason: 'wrong-language' }])
    expect(v2.versions.find((v) => v.schemaRevision === 2)?.referencesOutdated).toBe(true)
  })

  it('creates a content with its first version for the target (default: active)', async () => {
    const { api } = await setup()
    const created = await api.appContents.create(FTM, { name: 'New', langCode: 'en', data: doc(), schemaRevision: 2 })
    expect(created).toMatchObject({ schemaOutdated: true, publicStatus: 'missing-version', schemaRevision: null, version: { schemaRevision: 2 } })
    const listed = (await api.appContents.list(FTM)).find((c) => c.id === created.id)
    expect(listed).toMatchObject({ publicStatus: 'missing-version', versions: [expect.objectContaining({ schemaRevision: 2 })] })
    await expect(api.appContents.get(FTM, created.id, { schemaRevision: 1 })).rejects.toMatchObject({ status: 404 })
    await expect(api.schemas.version(FTM, 1)).resolves.toMatchObject({ contentCount: 1, missingContentCount: 1 })
  })

  it('lists every version newest first and reads one; superseded versions have no flags', async () => {
    const { api } = await setup()
    await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    await api.appContents.update(FTM, STARTER, { data: doc(A), schemaRevision: 2 })
    const list = await api.appContents.versions(FTM, STARTER)
    expect(list.map((v) => [v.schemaRevision, v.live, v.served])).toEqual([
      [2, true, false],
      [2, false, false],
      [1, true, true],
    ])
    const superseded = list[1]
    if (!superseded) throw new Error('missing')
    await expect(api.appContents.version(FTM, STARTER, superseded.id)).resolves.toMatchObject({ data: doc(), live: false, referencesOutdated: false, outdatedReferences: [] })
    await expect(api.appContents.version(FTM, STARTER, 'nope')).rejects.toMatchObject({ status: 404 })
  })

  it('prepares a verbatim copy validated against the target, storing nothing (§8.3.2)', async () => {
    const { api, controls } = await setup()
    const prepared = await api.appContents.prepare(FTM, STARTER, { schemaRevision: 2 })
    expect(prepared).toMatchObject({ schemaRevision: 2, schemaVersion: '3.0.0', basedOnVersionId: APP_SEED_IDS.ftmEnglishStarterVersion1, ok: false })
    expect(prepared.data).toEqual(ftmEnglishStarter)
    expect(prepared.issues.length).toBeGreaterThan(0)
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(1)
    const written = await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    const again = await api.appContents.prepare(FTM, STARTER, { schemaRevision: 2, fromVersionId: written.version?.id ?? '' })
    expect(again).toMatchObject({ ok: true, issues: [], data: doc() })
    await expect(api.appContents.prepare(FTM, STARTER, { schemaRevision: 2, fromVersionId: 'nope' })).rejects.toMatchObject({ code: 'CONTENT_VERSION_UNKNOWN' })
    await expect(api.appContents.prepare(FTM, STARTER, { schemaRevision: 5 })).rejects.toMatchObject({ code: 'SCHEMA_REVISION_UNKNOWN' })
  })

  it('re-resolves a revision’s live version as a new version, clearing a changed reference (§8.3.3)', async () => {
    const { api, controls } = await setup()
    await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    const c = controls.db.graphemes.find((g) => g.id === C)
    if (c) c.text = 'C'
    expect((await api.appContents.get(FTM, STARTER, { schemaRevision: 2 })).outdatedReferences).toEqual([{ path: '/stone', type: 'grapheme', id: C, reason: 'changed' }])
    const resolved = await api.appContents.resolve(FTM, STARTER, { schemaRevision: 2 })
    expect(resolved).toMatchObject({ version: { source: 're-resolve', schemaRevision: 2 }, outdatedReferences: [] })
    expect(contentVersionFailureOf(await caught(api.appContents.resolve(FTM, 'x')))).toBeNull()
    const created = await api.appContents.create(FTM, { name: 'Only 3', langCode: 'en', data: doc() , schemaRevision: 2 })
    expect(contentVersionFailureOf(await caught(api.appContents.resolve(FTM, created.id)))).toEqual({ kind: 'content-version-missing', schemaRevision: 1 })
  })

  it('serves the active revision’s version: activating revision 2 switches the content', async () => {
    const { api, controls } = await setup()
    await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    activate2(controls)
    const shown = await api.appContents.get(FTM, STARTER)
    expect(shown).toMatchObject({ schemaRevision: 2, schemaVersion: '3.0.0', publicStatus: 'served', version: { schemaRevision: 2, served: true } })
  })

  it('reports the served version’s outdated references and a content edited by the previous release', async () => {
    const { api, controls } = await setup()
    await api.appContents.update(FTM, STARTER, { data: doc(), schemaRevision: 2 })
    activate2(controls)
    const content = controls.db.appContents[0]
    if (content) content.previousReleaseEdit = true
    expect((await api.appContents.list(FTM))[0]).toMatchObject({ previousReleaseEdit: true, referencesOutdated: true })
    await api.appContents.resolve(FTM, STARTER)
    expect((await api.appContents.list(FTM))[0]).toMatchObject({ previousReleaseEdit: false, referencesOutdated: false })
  })

  it('adopts an unversioned content without re-validating it, recording references it cannot resolve (contract v5.1 §8.3.4)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const twoRefs: Definition = {
      ...v3,
      schemaVersion: '1.0.0',
      root: { type: 'object', fields: [...(v3.root.type === 'object' ? v3.root.fields : []), { key: 'other', required: false, node: { type: 'reference', to: ['grapheme'] } }] },
    }
    const app = await api.apps.create({ name: 'Adopt', url: 'https://adopt.example.org/', definition: twoRefs })
    const GONE = '7d1f0000-0000-4000-8000-00000000dead'
    const at = '2026-10-20T00:00:00.000Z'
    controls.db.appContents.push({
      id: 'unversioned',
      appId: app.id,
      name: 'Old',
      langCode: 'en',
      schemaVersion: '1.0.0',
      // No title (required): the previous release validated it; adoption doesn't check again.
      data: { stone: { type: 'grapheme', id: GONE }, other: { type: 'grapheme', id: A } },
      createdAt: at,
      updatedAt: at,
      createdBy: 'old@curiouslearning.org',
      updatedBy: 'old@curiouslearning.org',
      previousReleaseEdit: true,
    })
    const adopted = await api.appContents.resolve(app.id, 'unversioned')
    expect(adopted).toMatchObject({ publicStatus: 'not-resolved', resolvedAt: null, version: { source: 'adopted', schemaRevision: 1 } })
    expect(adopted.outdatedReferences.map((r) => [r.path, r.reason])).toEqual([
      ['/stone', 'missing'],
      ['/other', 'snapshot-stale'],
    ])
    const stored = controls.db.contentVersions.find((v) => v.contentId === 'unversioned')
    expect(stored?.references.map((r) => [r.path, r.fingerprint === ''])).toEqual([
      ['/stone', true],
      ['/other', false],
    ])
  })

  it('deletes a content with its versions', async () => {
    const { api, controls } = await setup()
    await api.appContents.remove(FTM, STARTER)
    expect(controls.db.contentVersions.filter((v) => v.contentId === STARTER)).toHaveLength(0)
  })
})

describe('mock drafts, as the API (Git Issue 120)', () => {
  const DRAFT = '80000000-0000-4000-8000-0000000009d1'
  /** An AI client's pending draft of the starter for revision 1 (the mock has no bearer caller, so tests add it). */
  function addDraft(controls: MockControls, data: Record<string, unknown> = { ...ftmEnglishStarter, title: 'Suggested' }, contentId: string = STARTER) {
    const shown = controls.db.contentVersions.find((v) => v.contentId === STARTER)
    if (!shown) throw new Error('The seed changed')
    // Kept apart from the versions, as the API keeps drafts in their own table.
    controls.db.contentDrafts.push({ ...shown, id: DRAFT, contentId, source: 'editor', createdBy: 'editor@curiouslearning.org', data, status: 'pending' })
  }
  /** A proposed document: an AI client created it, so it is its draft alone, with the document's name and language. */
  function addProposal(controls: MockControls, data: Record<string, unknown> = { ...ftmEnglishStarter, title: 'Proposed' }) {
    addDraft(controls, data, PROPOSED)
    Object.assign(controls.db.contentDrafts.at(-1) ?? {}, { appId: FTM, name: 'From AI', langCode: 'en' })
  }
  const PROPOSED = '50000000-0000-4000-8000-0000000009d2'

  it('never makes a draft live or served: the content lists it, and only ?draft=true reads it', async () => {
    const { api, controls } = await setup()
    addDraft(controls)
    const shown = await api.appContents.get(FTM, STARTER)
    expect(shown.data).toEqual(ftmEnglishStarter)
    expect(shown.version).toMatchObject({ id: APP_SEED_IDS.ftmEnglishStarterVersion1, served: true })
    expect(shown.drafts).toEqual([{ id: DRAFT, schemaRevision: 1, schemaVersion: '2.1.0', createdAt: expect.any(String) as unknown, createdBy: 'editor@curiouslearning.org', source: 'editor' }])
    expect(shown.versions.map((v) => v.id)).toEqual([APP_SEED_IDS.ftmEnglishStarterVersion1])
    await expect(api.appContents.get(FTM, STARTER, { schemaRevision: 1 })).resolves.toMatchObject({ version: { id: APP_SEED_IDS.ftmEnglishStarterVersion1 } })
    const draft = await api.appContents.get(FTM, STARTER, { draft: true })
    expect(draft).toMatchObject({ data: { title: 'Suggested' }, version: { id: DRAFT, live: false, served: false, draftStatus: 'pending', reviewedBy: null } })
    expect((await api.appContents.versions(FTM, STARTER)).map((v) => [v.id, v.live, v.draftStatus])).toEqual([
      [DRAFT, false, 'pending'],
      [APP_SEED_IDS.ftmEnglishStarterVersion1, true, null],
    ])
    expect(await caught(api.appContents.get(FTM, STARTER, { schemaRevision: 2, draft: true }))).toMatchObject({ status: 404 })
  })

  it('keeps a proposed document out of the contents: listed only with proposed, read only as its draft, counted nowhere', async () => {
    const { api, controls } = await setup()
    addProposal(controls)
    expect((await api.appContents.list(FTM)).map((c) => c.id)).not.toContain(PROPOSED)
    const listed = (await api.appContents.list(FTM, undefined, { proposed: true })).find((c) => c.id === PROPOSED)
    expect(listed).toMatchObject({ name: 'From AI', langCode: 'en', proposed: true, versions: [], schemaRevision: null, publicStatus: 'missing-version', drafts: [{ id: DRAFT }] })
    expect((await api.appContents.list(FTM, 'en', { proposed: true })).map((c) => c.id)).toContain(PROPOSED)
    expect((await api.appContents.list(FTM, 'fr', { proposed: true })).map((c) => c.id)).not.toContain(PROPOSED)
    // Another app's proposed document (the seed's, in the preview app) is not this app's.
    expect((await api.appContents.list(FTM, undefined, { proposed: true })).map((c) => c.id)).not.toContain(PREVIEW_SEED_IDS.proposed)
    expect(await caught(api.appContents.get(FTM, PREVIEW_SEED_IDS.proposed, { draft: true }))).toMatchObject({ status: 404 })
    expect(await caught(api.appContents.get(FTM, PROPOSED))).toMatchObject({ status: 404 })
    expect(await api.appContents.get(FTM, PROPOSED, { draft: true })).toMatchObject({ proposed: true, data: { title: 'Proposed' }, version: { id: DRAFT, draftStatus: 'pending', live: false } })
    expect((await api.appContents.versions(FTM, PROPOSED)).map((v) => [v.id, v.draftStatus])).toEqual([[DRAFT, 'pending']])
    await expect(api.schemas.version(FTM, 1)).resolves.toMatchObject({ contentCount: 1, missingContentCount: 0 })
  })

  it('makes a proposed document a content when its draft is accepted, and leaves nothing when it is discarded or deleted', async () => {
    const { api, controls } = await setup()
    addProposal(controls)
    const accepted = await api.appContents.acceptDraft(FTM, PROPOSED, DRAFT)
    expect(accepted).toMatchObject({ id: PROPOSED, name: 'From AI', proposed: false, drafts: [], publicStatus: 'served', version: { source: 'accepted', basedOnVersionId: DRAFT, live: true } })
    expect((await api.appContents.list(FTM)).map((c) => c.id)).toContain(PROPOSED)
    expect(controls.db.contentVersions.some((v) => v.id === DRAFT)).toBe(false)

    const discarded = await setup()
    addProposal(discarded.controls)
    await expect(discarded.api.appContents.discardDraft(FTM, PROPOSED, DRAFT)).resolves.toMatchObject({ draftStatus: 'discarded' })
    expect((await discarded.api.appContents.list(FTM, undefined, { proposed: true })).map((c) => c.id)).not.toContain(PROPOSED)
    expect(await caught(discarded.api.appContents.get(FTM, PROPOSED, { draft: true }))).toMatchObject({ status: 404 })

    const deleted = await setup()
    addProposal(deleted.controls)
    await deleted.api.appContents.remove(FTM, PROPOSED)
    expect((await deleted.api.appContents.list(FTM, undefined, { proposed: true })).map((c) => c.id)).not.toContain(PROPOSED)
    expect(deleted.controls.db.contentDrafts.filter((d) => d.contentId === PROPOSED)).toHaveLength(0)
  })

  it('refuses a proposed document’s accept once a person’s document took its name: 409 CONFLICT, nothing changes (review)', async () => {
    const { api, controls } = await setup()
    addProposal(controls)
    // A proposal never blocks a person: the name is free for a person's document.
    const taken = await api.appContents.create(FTM, { name: 'From AI', langCode: 'en', data: doc(), schemaRevision: 2 })
    expect(await caught(api.appContents.acceptDraft(FTM, PROPOSED, DRAFT))).toMatchObject({ status: 409, code: 'CONFLICT' })
    expect((await api.appContents.list(FTM, 'en')).filter((c) => c.name === 'From AI').map((c) => c.id)).toEqual([taken.id])
    expect((await api.appContents.list(FTM, undefined, { proposed: true })).find((c) => c.id === PROPOSED)).toMatchObject({ proposed: true, drafts: [{ id: DRAFT }] })
    expect(controls.db.contentVersions.some((v) => v.contentId === PROPOSED)).toBe(false)
  })

  it('accepts a pending draft as a new live version (source accepted, based on the draft) and marks it; 409 once reviewed, 404 unknown', async () => {
    const { api, controls } = await setup()
    addDraft(controls)
    const accepted = await api.appContents.acceptDraft(FTM, STARTER, DRAFT)
    expect(accepted).toMatchObject({ data: { title: 'Suggested' }, drafts: [], version: { source: 'accepted', basedOnVersionId: DRAFT, live: true, served: true, draftStatus: null } })
    expect((await api.appContents.versions(FTM, STARTER)).find((v) => v.id === DRAFT)).toMatchObject({ draftStatus: 'accepted', reviewedBy: 'admin@curiouslearning.org', reviewedAt: expect.any(String) as unknown, live: false })
    expect(await caught(api.appContents.acceptDraft(FTM, STARTER, DRAFT))).toMatchObject({ status: 409, code: 'CONFLICT' })
    expect(await caught(api.appContents.discardDraft(FTM, STARTER, DRAFT))).toMatchObject({ status: 409, code: 'CONFLICT' })
    expect(await caught(api.appContents.acceptDraft(FTM, STARTER, APP_SEED_IDS.ftmEnglishStarterVersion1))).toMatchObject({ status: 409 })
    expect(await caught(api.appContents.acceptDraft(FTM, STARTER, 'nope'))).toMatchObject({ status: 404 })
  })

  it('checks a draft again on accept: 422 CONTENT_INVALID changes nothing', async () => {
    const { api, controls } = await setup()
    addDraft(controls, { title: 'No levels' })
    expect(await caught(api.appContents.acceptDraft(FTM, STARTER, DRAFT))).toMatchObject({ status: 422, code: 'CONTENT_INVALID' })
    expect((await api.appContents.get(FTM, STARTER)).drafts.map((d) => d.id)).toEqual([DRAFT])
  })

  it('counts no draft for a schema version: a draft for revision 2 neither counts nor unblocks activating it', async () => {
    const { api, controls } = await setup()
    addDraft(controls, doc())
    const draft = controls.db.contentDrafts.find((v) => v.id === DRAFT)
    if (!draft) throw new Error('no draft')
    Object.assign(draft, { schemaRevision: 2 })
    await expect(api.schemas.version(FTM, 2)).resolves.toMatchObject({ contentCount: 0, missingContentCount: 1 })
    expect(await caught(api.schemas.activate(FTM, 2))).toMatchObject({ status: 409 })
  })

  it('discards a pending draft, leaving the live version as it was', async () => {
    const { api, controls } = await setup()
    addDraft(controls)
    await expect(api.appContents.discardDraft(FTM, STARTER, DRAFT)).resolves.toMatchObject({ id: DRAFT, draftStatus: 'discarded', reviewedBy: 'admin@curiouslearning.org', live: false })
    const shown = await api.appContents.get(FTM, STARTER)
    expect(shown).toMatchObject({ drafts: [], version: { id: APP_SEED_IDS.ftmEnglishStarterVersion1 } })
    expect(shown.data).toEqual(ftmEnglishStarter)
  })
})

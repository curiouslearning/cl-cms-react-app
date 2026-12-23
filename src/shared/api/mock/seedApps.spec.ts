import { activationBlockedOf } from '../schemaErrors'
import { createMockApi } from './createMockApi'
import { PREVIEW_SEED_IDS } from './seedApps'
import { APP_SEED_IDS, WORD_GARDEN_PROBLEMS } from './seed'

const APP = PREVIEW_SEED_IDS.app

describe('the spec 013 demo seed (research R15, FR-015)', () => {
  it('has the references preview: 2.1.0 active, 3.0.0 latest with grapheme, word and sound references', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    expect((await api.schemas.versions(APP)).map((v) => [v.revision, v.schemaVersion, v.active, v.latest, v.contentCount, v.missingContentCount])).toEqual([
      [2, '3.0.0', false, true, 2, 1],
      [1, '2.1.0', true, false, 3, 0],
    ])
    const v3 = await api.schemas.version(APP, 2)
    expect(v3.versionSuggestion).toMatchObject({ latest: '2.1.0', bump: 'major' })
    expect(JSON.stringify(v3.compiled)).toContain('"x-cms-ref":["grapheme","word"]')
    expect(JSON.stringify(v3.compiled)).toContain('"x-cms-ref":["sound"]')
  })

  it('lets a person see a language version: Haitian Creole lacks the letter c and its sound, Hindi has every letter (Git Issue 55)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const creole = await api.appContents.createLanguageVersion(APP, PREVIEW_SEED_IDS.moved, { langCode: 'haitian-creole', schemaRevision: 2, dryRun: true })
    expect(creole).toMatchObject({ ready: false, missingByType: { word: 0, syllable: 0, sentence: 0 } })
    expect(creole.missingByType.grapheme).toBeGreaterThan(0)
    expect(creole.missingByType.sound).toBeGreaterThan(0)
    expect([...new Set(creole.missing.map((m) => m.label))].sort()).toEqual(['c', expect.stringMatching(/^c \//)])
    await expect(api.appContents.createLanguageVersion(APP, PREVIEW_SEED_IDS.moved, { langCode: 'hi', schemaRevision: 2, dryRun: true })).resolves.toMatchObject({ ready: true, missing: [] })
  })

  it('has a content ready for 3.0.0, one waiting for it (blocking activation) and one with outdated references', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const contents = await api.appContents.list(APP)
    const by = (id: string) => contents.find((c) => c.id === id)
    expect(by(PREVIEW_SEED_IDS.moved)?.versions.map((v) => [v.schemaRevision, v.referencesOutdated])).toEqual([
      [1, false],
      [2, false],
    ])
    expect(by(PREVIEW_SEED_IDS.waiting)?.versions.map((v) => v.schemaRevision)).toEqual([1])
    // Git Issue 120: an AI client's pending draft, listed but not live.
    expect(by(PREVIEW_SEED_IDS.waiting)?.drafts.map((d) => [d.id, d.schemaRevision])).toEqual([[PREVIEW_SEED_IDS.waitingDraft, 1]])
    expect(by(PREVIEW_SEED_IDS.moved)?.drafts).toEqual([])
    // A proposed document an AI client created: listed only with proposed (Git Issue 120).
    expect(by(PREVIEW_SEED_IDS.proposed)).toBeUndefined()
    const withProposed = await api.appContents.list(APP, undefined, { proposed: true })
    expect(withProposed.find((c) => c.id === PREVIEW_SEED_IDS.proposed)).toMatchObject({ proposed: true, versions: [], drafts: [{ id: PREVIEW_SEED_IDS.proposedDraft, schemaRevision: 1 }] })
    expect(by(PREVIEW_SEED_IDS.outdated)?.versions.map((v) => [v.schemaRevision, v.referencesOutdated])).toEqual([
      [1, false],
      [2, true],
    ])
    const outdated = await api.appContents.get(APP, PREVIEW_SEED_IDS.outdated, { schemaRevision: 2 })
    expect(new Set(outdated.outdatedReferences.map((r) => r.reason))).toEqual(new Set(['changed']))
    expect(activationBlockedOf(await api.schemas.activate(APP, 2).catch((e: unknown) => e))?.blocking).toEqual([
      { contentId: PREVIEW_SEED_IDS.waiting, name: 'English – waiting for 3.0.0', langCode: 'en', reason: 'missing-version' },
    ])
  })

  it('has Word Garden (legacy), needing an import, with an unversioned content the previous release edited', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const wg = (await api.apps.list()).find((a) => a.name === 'Word Garden (legacy)')
    expect(wg).toMatchObject({ schemaStatus: 'needs-import', schemaRevision: null })
    await expect(api.apps.get(wg?.id ?? '')).resolves.toMatchObject({ schemaProblems: WORD_GARDEN_PROBLEMS })
    const [content] = await api.appContents.list(wg?.id ?? '')
    expect(content).toMatchObject({ previousReleaseEdit: true, versions: [], publicStatus: 'legacy', schemaOutdated: true })
  })
})

describe('the default seed’s AI drafts on Feed The Monster (Git Issue 120, found in the browser)', () => {
  const FTM = APP_SEED_IDS.ftm
  const STARTER = APP_SEED_IDS.ftmEnglishStarter

  it('has a pending draft of the English starter for the active revision, by an AI client, not live and not shown by default', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const shown = await api.appContents.get(FTM, STARTER)
    expect(shown.version).toMatchObject({ id: APP_SEED_IDS.ftmEnglishStarterVersion1, served: true })
    expect(shown.drafts).toEqual([{ id: APP_SEED_IDS.ftmEnglishStarterDraft, schemaRevision: 1, schemaVersion: '2.1.0', createdAt: expect.any(String) as unknown, createdBy: 'editor@curiouslearning.org', source: 'editor' }])
    const draft = await api.appContents.get(FTM, STARTER, { draft: true })
    expect(draft.data).not.toEqual(shown.data)
    expect(draft).toMatchObject({ data: { title: 'Feed the Monster (AI suggestion)' }, version: { id: APP_SEED_IDS.ftmEnglishStarterDraft, draftStatus: 'pending', live: false, served: false, reviewedBy: null } })
  })

  it('has a Swahili document an AI client proposed: listed only with proposed, read as its draft, counted nowhere', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    expect((await api.appContents.list(FTM)).map((c) => c.id)).not.toContain(APP_SEED_IDS.ftmProposed)
    const listed = (await api.appContents.list(FTM, undefined, { proposed: true })).find((c) => c.id === APP_SEED_IDS.ftmProposed)
    expect(listed).toMatchObject({ name: 'Swahili – proposed by AI', langCode: 'sw', proposed: true, versions: [], drafts: [{ id: APP_SEED_IDS.ftmProposedDraft }] })
    expect(await api.appContents.get(FTM, APP_SEED_IDS.ftmProposed, { draft: true })).toMatchObject({ proposed: true, version: { id: APP_SEED_IDS.ftmProposedDraft, draftStatus: 'pending' } })
    await expect(api.schemas.version(FTM, 1)).resolves.toMatchObject({ contentCount: 1, missingContentCount: 0 })
  })
})

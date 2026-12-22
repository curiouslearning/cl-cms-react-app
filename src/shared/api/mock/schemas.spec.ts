import { ApiError } from '../errors'
import { activationBlockedOf, saveFailureOf } from '../schemaErrors'
import type { Definition, DefinitionNode, Field } from '../types'
import { createMockApi } from './createMockApi'
import ftmContentSchema from './fixtures/ftm-content-schema.json'
import { APP_SEED_IDS, defaultSeed, legacyApp, WORD_GARDEN_PROBLEMS, WORD_GARDEN_SCHEMA } from './seed'
import { needsImportProblems } from './schemas'

const FTM = APP_SEED_IDS.ftm
const WG = APP_SEED_IDS.wordGarden
const f = (key: string, node: DefinitionNode, required = false): Field => ({ key, required, node })
const def = (schemaVersion: string, fields: Field[] = [f('title', { type: 'string' }, true)]): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields },
  definitions: {},
})
/** The seed plus Word Garden (legacy), which needs an import. */
function withLegacy() {
  const seed = defaultSeed()
  seed.apps.push(legacyApp(WG, 'Word Garden (legacy)', WORD_GARDEN_SCHEMA, WORD_GARDEN_PROBLEMS, '2026-09-29T10:00:00.000Z'))
  return seed
}
const caught = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error)

describe('mock schema versions (spec 013, contract v5 §8.1, §3.4)', () => {
  it('seeds FTM 2.1.0 as revision 1, active and latest, with its guardrail warnings and its content counted', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const active = await api.schemas.active(FTM)
    expect(active).toMatchObject({ revision: 1, schemaVersion: '2.1.0', source: 'legacy', active: true, latest: true, contentCount: 1, missingContentCount: 0 })
    // Contract §3.2: 8 NESTING_DEEP and 3 NESTED_OBJECT_LISTS, nothing else.
    expect(active.warnings.filter((w) => w.code === 'NESTING_DEEP')).toHaveLength(8)
    expect(active.warnings.filter((w) => w.code === 'NESTED_OBJECT_LISTS')).toHaveLength(3)
    expect(active.warnings).toHaveLength(11)
    await expect(api.apps.get(FTM)).resolves.toMatchObject({ schemaRevision: 1, latestSchemaRevision: 1, schemaStatus: 'current', schemaProblems: [], schema: active.compiled })
  })

  it('reports an app whose stored schema cannot be imported as needing an import, with the import’s own problems', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor', seed: withLegacy() })
    expect(needsImportProblems(WORD_GARDEN_SCHEMA)).toEqual(WORD_GARDEN_PROBLEMS)
    await expect(api.apps.get(WG)).resolves.toMatchObject({ schemaRevision: null, latestSchemaRevision: null, schemaStatus: 'needs-import', schemaProblems: WORD_GARDEN_PROBLEMS })
    await expect(api.schemas.active(WG)).rejects.toMatchObject({ status: 404 })
    await expect(api.schemas.versions(WG)).resolves.toEqual([])
  })

  it('checks against the latest version: problems, compiled schemas when ok, the suggestion and the understated bump', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const ftm = (await api.schemas.active(FTM)).definition
    const tighter: Definition = { ...ftm, schemaVersion: '2.2.0', root: { ...ftm.root, fields: [...(ftm.root.fields ?? []), f('extra', { type: 'string' }, true)] } }
    const result = await api.schemas.check(FTM, tighter)
    expect(result).toMatchObject({ ok: true, errors: [], versionSuggestion: { latest: '2.1.0', bump: 'major', suggested: '3.0.0' } })
    expect(result.versionSuggestion.breakingChanges).toEqual([expect.objectContaining({ code: 'REQUIRED_FIELD_ADDED', path: '/extra' })])
    expect(result.warnings.at(-1)).toMatchObject({ code: 'SCHEMA_VERSION_UNDERSTATES_CHANGE', severity: 'warning' })
    expect(result.compiled).toMatchObject({ 'x-schema-version': '2.2.0' })
    const broken = await api.schemas.check(FTM, def('x'))
    expect(broken).toMatchObject({ ok: false, compiled: null, publicSchema: null })
    expect(broken.errors.map((e) => e.code)).toEqual(['SCHEMA_VERSION_INVALID'])
  })

  it('answers 400 VALIDATION_ERROR for a malformed definition, and 403 to editors', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    // A malformed request body, as a client could send it.
    const malformed = { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [{ key: 'a' }] } } as unknown as Definition
    await expect(api.schemas.check(FTM, malformed)).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    const editor = createMockApi({ signedInAs: 'user' }).api
    await expect(editor.schemas.check(FTM, def('1.0.0'))).rejects.toMatchObject({ status: 403 })
    await expect(editor.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })).rejects.toMatchObject({ status: 403 })
  })

  it('saves a new version that is latest but not active, keeping its warnings and suggestion', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const saved = await api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })
    expect(saved).toMatchObject({ revision: 2, schemaVersion: '3.0.0', source: 'builder', active: false, latest: true, contentCount: 0, missingContentCount: 1 })
    expect(saved.versionSuggestion).toMatchObject({ latest: '2.1.0', bump: 'major' })
    expect((await api.schemas.versions(FTM)).map((v) => [v.revision, v.active, v.latest])).toEqual([
      [2, false, true],
      [1, true, false],
    ])
    await expect(api.schemas.active(FTM)).resolves.toMatchObject({ revision: 1 })
    await expect(api.apps.get(FTM)).resolves.toMatchObject({ schemaRevision: 1, latestSchemaRevision: 2, schemaVersion: '2.1.0' })
    await expect(api.schemas.version(FTM, 2)).resolves.toEqual(saved)
  })

  it('applies the save rules in order: stale base, errors, the no-op, a taken version, a version not greater', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })
    expect(saveFailureOf(await caught(api.schemas.save(FTM, { definition: def('4.0.0'), baseRevision: 1 })))).toEqual({ kind: 'revision-conflict', latestRevision: 2 })
    expect(saveFailureOf(await caught(api.schemas.save(FTM, { definition: def('x'), baseRevision: 2 })))).toMatchObject({
      kind: 'definition-invalid',
      errors: [expect.objectContaining({ code: 'SCHEMA_VERSION_INVALID' })],
      versionSuggestion: expect.objectContaining({ latest: '3.0.0' }),
    })
    await expect(api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 2 })).resolves.toMatchObject({ revision: 2 })
    expect(saveFailureOf(await caught(api.schemas.save(FTM, { definition: def('2.1.0', []), baseRevision: 2 })))).toEqual({ kind: 'version-taken', revision: 1 })
    expect(saveFailureOf(await caught(api.schemas.save(FTM, { definition: def('2.5.0', []), baseRevision: 2 })))).toEqual({
      kind: 'version-not-greater',
      latestSchemaVersion: '3.0.0',
      suggested: '4.0.0',
    })
    const understated = await api.schemas.save(FTM, { definition: def('3.1.0', []), baseRevision: 2 })
    expect(understated.warnings.map((w) => w.code)).toContain('SCHEMA_VERSION_UNDERSTATES_CHANGE')
  })

  it('activates an app’s first version when it is saved, and accepts any valid version for it', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', seed: withLegacy() })
    const first = await api.schemas.save(WG, { definition: def('1.4.0'), baseRevision: null })
    expect(first).toMatchObject({ revision: 1, active: true, latest: true, versionSuggestion: { bump: 'initial', suggested: '1.0.0' } })
    await expect(api.apps.get(WG)).resolves.toMatchObject({ schemaRevision: 1, schemaStatus: 'current', schemaProblems: [], schemaVersion: '1.4.0' })
  })

  it('imports an upload or the app’s own schema without saving, with the import warnings (contract §4)', async () => {
    const fetchSchema = jest.fn(() => structuredClone(ftmContentSchema))
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema, seed: withLegacy() })
    const upload = await api.schemas.importSchema(WG, { from: 'upload', schema: ftmContentSchema })
    expect(upload).toMatchObject({ ok: true, source: 'import-upload', sourceUrl: null, versionSuggestion: { bump: 'initial' } })
    expect(upload.definition.schemaVersion).toBe('2.1.0')
    const fetched = await api.schemas.importSchema(WG, { from: 'app-url' })
    expect(fetched).toMatchObject({ source: 'import-app-url', sourceUrl: 'https://wg.example.org/content-schema.json' })
    expect(fetchSchema).toHaveBeenCalledWith('https://wg.example.org/content-schema.json')
    await expect(api.schemas.versions(WG)).resolves.toEqual([])
    await expect(api.schemas.importSchema(WG, { from: 'upload', schema: { type: 'string' } })).rejects.toMatchObject({ status: 422, code: 'IMPORT_FAILED' })
  })

  it('answers 422 SCHEMA_FETCH_FAILED when the app’s schema cannot be fetched', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', fetchSchema: () => { throw new Error('HTTP 404') } })
    const error = await caught(api.schemas.importSchema(FTM, { from: 'app-url' }))
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, code: 'SCHEMA_FETCH_FAILED', message: 'Could not fetch the app schema from http://localhost:5720/content-schema.json: HTTP 404' })
  })

  it('answers 404 for an unknown app or revision and 400 for a revision below 1', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.schemas.version(FTM, 9)).rejects.toMatchObject({ status: 404 })
    await expect(api.schemas.version(FTM, 0)).rejects.toMatchObject({ status: 400 })
    await expect(api.schemas.versions('40000000-0000-4000-8000-000000000999')).rejects.toMatchObject({ status: 404 })
  })

  it('reports readiness: contents without a version for the revision, or edited by the previous release, block it (§8.1a)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    await api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })
    await expect(api.schemas.readiness(FTM, 1)).resolves.toEqual({ revision: 1, active: true, ready: true, blocking: [] })
    await expect(api.schemas.readiness(FTM, 2)).resolves.toEqual({
      revision: 2,
      active: false,
      ready: false,
      blocking: [{ contentId: APP_SEED_IDS.ftmEnglishStarter, name: 'English – starter levels', langCode: 'en', reason: 'missing-version' }],
    })
    const content = controls.db.appContents[0]
    if (content) content.previousReleaseEdit = true
    await expect(api.schemas.readiness(FTM, 1)).resolves.toMatchObject({ ready: false, blocking: [{ reason: 'previous-release-edit' }] })
  })

  it('refuses a blocked activation with 409 ACTIVATION_BLOCKED, changing nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })
    const error = await caught(api.schemas.activate(FTM, 2))
    expect(activationBlockedOf(error)).toEqual({ revision: 2, blocking: [expect.objectContaining({ reason: 'missing-version' })] })
    await expect(api.schemas.active(FTM)).resolves.toMatchObject({ revision: 1 })
    await expect(api.schemas.activations(FTM)).resolves.toHaveLength(1)
  })

  it('activates a ready version: the app’s schema and every content switch, and it is recorded; switching back works', async () => {
    const { api } = createMockApi({ signedInAs: 'admin', now: () => new Date('2026-10-22T12:00:00.000Z') })
    await api.schemas.save(FTM, { definition: def('3.0.0'), baseRevision: 1 })
    await api.appContents.update(APP_SEED_IDS.ftm, APP_SEED_IDS.ftmEnglishStarter, { data: { title: 'Hi' }, schemaRevision: 2 })
    await expect(api.schemas.activate(FTM, 2)).resolves.toMatchObject({ revision: 2, active: true })
    await expect(api.apps.get(FTM)).resolves.toMatchObject({ schemaRevision: 2, schemaVersion: '3.0.0' })
    const content = await api.appContents.get(FTM, APP_SEED_IDS.ftmEnglishStarter)
    expect(content).toMatchObject({ schemaRevision: 2, data: { title: 'Hi' }, publicStatus: 'served' })
    await api.schemas.activate(FTM, 2)
    await api.schemas.activate(FTM, 1)
    expect((await api.schemas.activations(FTM)).map((a) => [a.revision, a.previousRevision, a.activatedBy])).toEqual([
      [1, 2, 'admin@curiouslearning.org'],
      [2, 1, 'admin@curiouslearning.org'],
      [1, null, 'system'],
    ])
    const editor = createMockApi({ signedInAs: 'user' }).api
    await expect(editor.schemas.activate(FTM, 1)).rejects.toMatchObject({ status: 403 })
  })
})

describe('mock schema proposals (Git Issue 119)', () => {
  it('seeds a proposal for FTM that anyone signed in reads as an import result, checked against the latest version', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const proposal = await api.schemas.proposal(FTM)
    expect(proposal).toMatchObject({ appId: FTM, engineSlug: 'feed-the-monster', source: 'import-upload', sourceUrl: null, ok: true })
    expect(proposal?.definition.schemaVersion).toBe('2.2.0')
    expect(proposal?.versionSuggestion.latest).toBe('2.1.0')
  })

  it('answers null for an app without one, and for an unknown app (the API’s 404, as the HTTP client reads it)', async () => {
    const { api } = createMockApi({ seed: withLegacy(), signedInAs: 'admin' })
    await expect(api.schemas.proposal(WG)).resolves.toBeNull()
    await expect(api.schemas.proposal('no-such-app')).resolves.toBeNull()
  })

  it('answers none once the app is unlinked or linked to another engine, as the API does, and again when re-linked to the proposal’s engine', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.schemas.proposal(FTM)).resolves.toMatchObject({ engineSlug: 'feed-the-monster' })
    await api.apps.update(FTM, { engineSlug: null })
    await expect(api.schemas.proposal(FTM)).resolves.toBeNull()
    await api.apps.update(FTM, { engineSlug: 'story-reader' })
    await expect(api.schemas.proposal(FTM)).resolves.toBeNull()
    await api.apps.update(FTM, { engineSlug: 'feed-the-monster' })
    await expect(api.schemas.proposal(FTM)).resolves.toMatchObject({ engineSlug: 'feed-the-monster' })
  })

  it('lets admins dismiss it by its upload, 404 once gone, and refuses editors', async () => {
    const user = createMockApi({ signedInAs: 'user' })
    const upload = (await user.api.schemas.proposal(FTM))?.contentItemId ?? ''
    await expect(user.api.schemas.dismissProposal(FTM, upload)).rejects.toMatchObject({ status: 403 })
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.schemas.dismissProposal(FTM, upload)
    await expect(api.schemas.proposal(FTM)).resolves.toBeNull()
    await expect(api.schemas.dismissProposal(FTM, upload)).rejects.toMatchObject({ status: 404 })
  })

  it('refuses to dismiss a proposal a newer upload replaced, as the API does (409 SCHEMA_PROPOSAL_REPLACED), keeping it', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const stored = (await api.schemas.proposal(FTM))?.contentItemId
    await expect(api.schemas.dismissProposal(FTM, 'an-older-upload')).rejects.toMatchObject({
      status: 409,
      code: 'SCHEMA_PROPOSAL_REPLACED',
      details: { contentItemId: stored },
    })
    await expect(api.schemas.proposal(FTM)).resolves.toMatchObject({ contentItemId: stored })
  })
})


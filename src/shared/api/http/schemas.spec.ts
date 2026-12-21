import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { activationBlockedOf, saveFailureOf } from '../schemaErrors'
import type { Definition } from '../types'
import { httpSchemas } from './schemas'
import { createTransport } from './transport'

const A = fx.appSummaryJson.id
const base = `/api/apps/${A}/schema`
const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, schemas: httpSchemas(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}
// The fixture is a valid definition document (contract §2).
const definition = fx.definitionJson as Definition

describe('HTTP schema versions (spec 013, contract v5 §8.1)', () => {
  it('reads the active version with GET /api/apps/{id}/schema', async () => {
    const { fake, schemas } = setup({ [`GET ${base}`]: { json: fx.schemaVersionJson } })
    await expect(schemas.active(A)).resolves.toEqual(fx.schemaVersionJson)
    expect(fake.only()).toMatchObject({ method: 'GET', path: base })
  })

  it('lists versions with GET …/schema/versions and reads one with GET …/schema/versions/{revision}', async () => {
    const { fake, schemas } = setup({
      [`GET ${base}/versions`]: { json: [fx.schemaVersionSummaryJson] },
      [`GET ${base}/versions/1`]: { json: fx.schemaVersionJson },
    })
    await expect(schemas.versions(A)).resolves.toEqual([fx.schemaVersionSummaryJson])
    await expect(schemas.version(A, 1)).resolves.toMatchObject({ revision: 1, active: true, latest: true, missingContentCount: 0 })
    expect(fake.calls.map((c) => c.path)).toEqual([`${base}/versions`, `${base}/versions/1`])
  })

  it('saves with POST …/schema/versions {definition, baseRevision, importedFrom?}', async () => {
    const { fake, schemas } = setup({ [`POST ${base}/versions`]: { status: 201, json: fx.schemaVersionJson } })
    await schemas.save(A, { definition, baseRevision: null })
    await schemas.save(A, { definition, baseRevision: 3, importedFrom: { source: 'import-app-url', sourceUrl: 'http://x.org/content-schema.json' } })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { definition: fx.definitionJson, baseRevision: null },
      { definition: fx.definitionJson, baseRevision: 3, importedFrom: { source: 'import-app-url', sourceUrl: 'http://x.org/content-schema.json' } },
    ])
  })

  it('passes the save refusals on with their code and details (contract §7.2)', async () => {
    const { schemas } = setup({
      [`POST ${base}/versions`]: { status: 409, json: fx.errorJson('SCHEMA_REVISION_CONFLICT', 'Another admin saved', { latestRevision: 4 }) },
    })
    const error = await schemas.save(A, { definition, baseRevision: 3 }).catch((e: unknown) => e)
    expect(saveFailureOf(error)).toEqual({ kind: 'revision-conflict', latestRevision: 4 })
  })

  it('checks with POST …/schema/check {definition} and imports with POST …/schema/import', async () => {
    const imported = { ...fx.checkResultJson, definition: fx.definitionJson, source: 'import-upload', sourceUrl: null }
    const { fake, schemas } = setup({
      [`POST ${base}/check`]: { json: fx.checkResultJson },
      [`POST ${base}/import`]: { json: imported },
    })
    await expect(schemas.check(A, definition)).resolves.toEqual(fx.checkResultJson)
    await expect(schemas.importSchema(A, { from: 'upload', schema: fx.appSchemaJson })).resolves.toEqual(imported)
    await schemas.importSchema(A, { from: 'app-url' })
    expect(fake.calls.map((c) => c.body)).toEqual([{ definition: fx.definitionJson }, { from: 'upload', schema: fx.appSchemaJson }, { from: 'app-url' }])
  })

  it('activates with POST …/versions/{revision}/activate, reads readiness and the activation history', async () => {
    const readiness = { revision: 2, active: false, ready: false, blocking: [{ contentId: 'c1', name: 'English', langCode: 'en', reason: 'missing-version' }] }
    const activation = { id: 'a1', appId: A, revision: 1, schemaVersion: '1.0.0', previousRevision: null, activatedAt: fx.T, activatedBy: 'system' }
    const { fake, schemas } = setup({
      [`POST ${base}/versions/2/activate`]: [{ json: fx.schemaVersionJson }, { status: 409, json: fx.errorJson('ACTIVATION_BLOCKED', 'Blocked', { revision: 2, blocking: readiness.blocking }) }],
      [`GET ${base}/versions/2/readiness`]: { json: readiness },
      [`GET ${base}/activations`]: { json: [activation] },
    })
    await expect(schemas.activate(A, 2)).resolves.toEqual(fx.schemaVersionJson)
    expect(activationBlockedOf(await schemas.activate(A, 2).catch((e: unknown) => e))).toEqual({ revision: 2, blocking: readiness.blocking })
    await expect(schemas.readiness(A, 2)).resolves.toEqual(readiness)
    await expect(schemas.activations(A)).resolves.toEqual([activation])
    expect(fake.calls[0]).toMatchObject({ method: 'POST', body: undefined })
  })
})

describe('HTTP schema proposals (Git Issue 119)', () => {
  it('reads the proposal with GET …/schema/proposal', async () => {
    const { fake, schemas } = setup({ [`GET ${base}/proposal`]: { json: fx.schemaProposalJson } })
    await expect(schemas.proposal(A)).resolves.toEqual(fx.schemaProposalJson)
    expect(fake.only()).toMatchObject({ method: 'GET', path: `${base}/proposal` })
  })

  it('reads a 404 as no proposal, and passes on any other failure', async () => {
    const missing = setup({ [`GET ${base}/proposal`]: { status: 404, json: { error: `App ${A} has no schema proposal`, code: 'NOT_FOUND' } } })
    await expect(missing.schemas.proposal(A)).resolves.toBeNull()
    const failing = setup({ [`GET ${base}/proposal`]: { status: 500, json: { error: 'boom' } } })
    await expect(failing.schemas.proposal(A)).rejects.toMatchObject({ status: 500 })
  })

  it('dismisses with DELETE …/schema/proposal, naming the upload of the proposal opened', async () => {
    const { fake, schemas } = setup({ [`DELETE ${base}/proposal`]: { status: 204 } })
    await expect(schemas.dismissProposal(A, fx.schemaProposalJson.contentItemId)).resolves.toBeUndefined()
    expect(fake.only()).toMatchObject({ method: 'DELETE', path: `${base}/proposal`, query: { contentItemId: fx.schemaProposalJson.contentItemId } })
  })
})


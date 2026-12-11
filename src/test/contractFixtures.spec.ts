import Ajv2020 from 'ajv/dist/2020'

import snapshot from './contract/openapi-schemas.json'
import * as fx from './contractFixtures'

/**
 * Spec 076 (US2): the HTTP specs prove the client against these fixtures, so the fixtures must follow the API's
 * contract. Each one is validated against its schema in the committed snapshot of the contract's
 * `components.schemas` (refreshed by `scripts/contract/refresh-schemas.mjs`). Formats are not asserted (the snapshot
 * is checked for shape, not for date or URI syntax).
 */
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false })
ajv.addSchema({ $id: 'contract', components: { schemas: snapshot.schemas } })

/**
 * Error codes the contract's responses name (422 `ContentInvalid`, `SchemaFetchFailed`) but its `Error` schema's
 * `code` enum leaves out: a gap in the API's document, reported to the API. A fixture with one of these codes is
 * checked with the code set aside; the last case fails once the API adds them, so this list is then removed.
 */
const CODES_MISSING_FROM_THE_ENUM = ['SCHEMA_FETCH_FAILED', 'CONTENT_INVALID']
const errorCodes: readonly string[] = snapshot.schemas.Error.properties.error.properties.code.enum

function withoutGapCode(json: unknown): unknown {
  const envelope = json as { error: { code: string } }
  if (!CODES_MISSING_FROM_THE_ENUM.includes(envelope.error.code)) return json
  return { ...envelope, error: { ...envelope.error, code: 'VALIDATION_ERROR' } }
}

function errorsOf(schema: string, json: unknown): string[] {
  const validate = ajv.compile({ $ref: `contract#/components/schemas/${schema}` })
  return validate(json) ? [] : (validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`)
}

const FIXTURES: readonly (readonly [fixture: string, schema: string, json: unknown])[] = [
  ['sessionUserJson', 'SessionUser', fx.sessionUserJson],
  ['signedOutJson', 'Session', fx.signedOutJson],
  ['signedInJson', 'Session', fx.signedInJson],
  ['firebaseSignedOutJson', 'Session', fx.firebaseSignedOutJson],
  ['firebaseSignedInJson', 'Session', fx.firebaseSignedInJson],
  ['languageStatesJson', 'StateMachineDescription', fx.languageStatesJson],
  ['languageJson', 'Language', fx.languageJson],
  ['engineJson', 'Engine', fx.engineJson],
  ['contentItemJson', 'ContentItem', fx.contentItemJson],
  ['reservedEngineJson', 'ReservedEngine', fx.reservedEngineJson],
  ['coreSlugJson', 'CoreSlugReservation', fx.coreSlugJson],
  ['tokenJson', 'McpToken', fx.tokenJson],
  ['createdTokenJson', 'CreatedMcpToken', fx.createdTokenJson],
  ['userJson', 'User', fx.userJson],
  ["errorJson('NOT_FOUND', …)", 'Error', fx.errorJson('NOT_FOUND', 'Not found')],
  ['phonemeJson', 'Phoneme', fx.phonemeJson],
  ['soundJson', 'Sound', fx.soundJson],
  ['graphemeJson', 'Grapheme', fx.graphemeJson],
  ['wordJson', 'Word', fx.wordJson],
  ['appSchemaJson', 'AppSchemaDocument', fx.appSchemaJson],
  ['appSummaryJson', 'AppSummary', fx.appSummaryJson],
  ['appJson', 'App', fx.appJson],
  ['definitionJson', 'Definition', fx.definitionJson],
  ['versionSuggestionJson', 'VersionSuggestion', fx.versionSuggestionJson],
  ['schemaVersionSummaryJson', 'SchemaVersionSummary', fx.schemaVersionSummaryJson],
  ['schemaVersionJson', 'SchemaVersion', fx.schemaVersionJson],
  ['checkResultJson', 'CheckResult', fx.checkResultJson],
  ['contentSummaryJson', 'AppContentSummary', fx.contentSummaryJson],
  ['contentVersionSummaryJson', 'ContentVersionSummary', fx.contentVersionSummaryJson],
  ['appContentJson', 'AppContent', fx.appContentJson],
  ['schemaFetchFailedJson', 'Error', fx.schemaFetchFailedJson],
  ['contentInvalidJson', 'Error', fx.contentInvalidJson],
  ['revisionJson', 'Revision', fx.revisionJson],
  ['runningRevisionJson', 'RunningRevision', fx.runningRevisionJson],
  ['rollbackRevisionJson', 'Revision', fx.rollbackRevisionJson],
  ['revisionListJson', 'RevisionList', fx.revisionListJson],
  ['revisionDetailJson', 'RevisionDetail', fx.revisionDetailJson],
  ['revisionPreviewJson', 'RevisionPreview', fx.revisionPreviewJson],
]

describe('contract fixtures follow the API contract (spec 076, US2)', () => {
  it('name the contract version of the snapshot they are checked against', () => {
    expect(fx.CONTRACT_VERSION).toBe(snapshot.version)
  })

  it.each(FIXTURES)('%s is a valid %s', (_, schema, json) => {
    expect(errorsOf(schema, schema === 'Error' ? withoutGapCode(json) : json)).toEqual([])
  })

  it('sets aside only the error codes the contract leaves out of its enum', () => {
    for (const code of CODES_MISSING_FROM_THE_ENUM) expect(errorCodes).not.toContain(code)
  })

  it('refuses a fixture that breaks its schema', () => {
    expect(errorsOf('ContentItem', { ...fx.contentItemJson, version: '3' })).toEqual(['/version must be integer'])
  })
})

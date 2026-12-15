import Ajv2020 from 'ajv/dist/2020'

import snapshot from './contract/openapi-schemas.json'
import * as fx from './contractFixtures'

/**
 * Spec 076 (US2): the HTTP specs prove the client against these fixtures, so the fixtures must follow the API's
 * contract. Each export of the fixture module is validated against its schema in the committed snapshot of the
 * contract's `components.schemas` (refreshed by `scripts/contract/refresh-schemas.mjs`), with properties the schema
 * does not declare refused, so a fixture can't carry a field the API doesn't send. Formats are not asserted (the
 * snapshot is checked for shape, not for date or URI syntax).
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
type JsonObject = { [key: string]: Json }

const isObject = (value: Json | undefined): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value)
const REF = '#/components/schemas/'
const OPEN_REF = '#/components/open/'

/**
 * The schema with every object that lists its `properties` closed (`unevaluatedProperties: false`), unless it already
 * says what else it takes. An `allOf` part stays open and the `allOf` itself is closed, so a composed object takes the
 * properties of all its parts; a component an `allOf` names is taken from its open copy for the same reason.
 */
function closed(schema: Json, part = false): Json {
  if (Array.isArray(schema)) return schema.map((item) => closed(item))
  if (!isObject(schema)) return schema
  const out: JsonObject = {}
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'allOf' && Array.isArray(value)) {
      out[key] = value.map((member) => {
        if (isObject(member) && typeof member['$ref'] === 'string' && member['$ref'].startsWith(REF)) {
          return { ...member, $ref: OPEN_REF + member['$ref'].slice(REF.length) }
        }
        return closed(member, true)
      })
    } else {
      out[key] = closed(value)
    }
  }
  const declares = isObject(schema['properties']) || Array.isArray(schema['allOf'])
  const saysWhatElse = 'additionalProperties' in schema || 'unevaluatedProperties' in schema || 'patternProperties' in schema
  if (declares && !saysWhatElse && !part) out['unevaluatedProperties'] = false
  return out
}

const schemas = Object.fromEntries(Object.entries(snapshot.schemas as Record<string, Json>).map(([name, schema]) => [name, closed(schema)]))
const open = Object.fromEntries(Object.entries(snapshot.schemas as Record<string, Json>).map(([name, schema]) => [name, closed(schema, true)]))
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false })
ajv.addSchema({ $id: 'contract', components: { schemas, open } })

/**
 * Error codes the contract's 422 responses name (`ContentInvalid`, `SchemaFetchFailed`) but its `Error` schema's
 * `code` enum leaves out: a gap in the API's document, reported to the API. Those responses have no schema of their
 * own (both answer the plain `Error`), so a fixture with one of these codes is checked as an `Error` with the code set
 * aside; the last case fails once the API adds them, so this list is then removed.
 */
const CODES_MISSING_FROM_THE_ENUM = ['SCHEMA_FETCH_FAILED', 'CONTENT_INVALID']
const errorCodes: readonly string[] = snapshot.schemas.Error.properties.error.properties.code.enum

function withoutGapCode(json: unknown): unknown {
  const envelope = json as { error: { code: string } }
  if (!CODES_MISSING_FROM_THE_ENUM.includes(envelope.error.code)) return json
  return { ...envelope, error: { ...envelope.error, code: 'VALIDATION_ERROR' } }
}

function errorsOf(schema: string, json: unknown): string[] {
  const validate = ajv.compile({ $ref: `contract${REF}${schema}` })
  if (validate(json)) return []
  const messages = (validate.errors ?? []).map((e) => {
    const extra: unknown = e.params['unevaluatedProperty']
    return `${e.instancePath || '/'} ${e.message ?? ''}${typeof extra === 'string' ? `: ${extra}` : ''}`
  })
  return [...new Set(messages)]
}

/** Every export of `contractFixtures.ts`: the contract schema it answers as, or why it is not a fixture. */
const SCHEMA_OF: Readonly<Record<string, string | { readonly notAFixture: string }>> = {
  CONTRACT_VERSION: { notAFixture: 'the contract version, checked below' },
  T: { notAFixture: 'a timestamp the fixtures use' },
  errorJson: { notAFixture: 'builds error envelopes; one is checked below' },
  sessionUserJson: 'SessionUser',
  signedOutJson: 'Session',
  signedInJson: 'Session',
  firebaseConfigJson: 'FirebaseWebConfig',
  firebaseSignedOutJson: 'Session',
  firebaseSignedInJson: 'Session',
  languageStatesJson: 'StateMachineDescription',
  languageJson: 'Language',
  engineJson: 'Engine',
  contentItemJson: 'ContentItem',
  reservedEngineJson: 'ReservedEngine',
  coreSlugJson: 'CoreSlugReservation',
  tokenJson: 'McpToken',
  createdTokenJson: 'CreatedMcpToken',
  userJson: 'User',
  phonemeJson: 'Phoneme',
  soundJson: 'Sound',
  graphemeJson: 'Grapheme',
  wordJson: 'Word',
  appSchemaJson: 'AppSchemaDocument',
  appSummaryJson: 'AppSummary',
  appJson: 'App',
  definitionJson: 'Definition',
  versionSuggestionJson: 'VersionSuggestion',
  schemaVersionSummaryJson: 'SchemaVersionSummary',
  schemaVersionJson: 'SchemaVersion',
  checkResultJson: 'CheckResult',
  contentSummaryJson: 'AppContentSummary',
  contentVersionSummaryJson: 'ContentVersionSummary',
  appContentJson: 'AppContent',
  schemaFetchFailedJson: 'Error',
  contentInvalidJson: 'Error',
  revisionJson: 'Revision',
  runningRevisionJson: 'RunningRevision',
  rollbackRevisionJson: 'Revision',
  revisionListJson: 'RevisionList',
  revisionDetailJson: 'RevisionDetail',
  revisionPreviewJson: 'RevisionPreview',
}

const fixtureModule: Readonly<Record<string, unknown>> = fx
const FIXTURES: readonly (readonly [fixture: string, schema: string, json: unknown])[] = [
  ...Object.entries(fixtureModule).flatMap(([name, json]) => {
    const schema = SCHEMA_OF[name]
    return typeof schema === 'string' ? [[name, schema, json] as const] : []
  }),
  ["errorJson('NOT_FOUND', …)", 'Error', fx.errorJson('NOT_FOUND', 'Not found')],
]

describe('contract fixtures follow the API contract (spec 076, US2)', () => {
  it('maps every export of the fixture module to a schema (or says why it is not a fixture), and nothing else', () => {
    expect(Object.keys(fixtureModule).filter((name) => !(name in SCHEMA_OF))).toEqual([])
    expect(Object.keys(SCHEMA_OF).filter((name) => !(name in fixtureModule))).toEqual([])
    for (const schema of Object.values(SCHEMA_OF)) if (typeof schema === 'string') expect(snapshot.schemas).toHaveProperty(schema)
  })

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

  it('refuses a property the schema does not declare, at the top, nested, and in a composed object', () => {
    expect(errorsOf('ContentItem', { ...fx.contentItemJson, extra: 1 })).toEqual(['/ must NOT have unevaluated properties: extra'])
    expect(errorsOf('Session', { ...fx.signedInJson, user: { ...fx.sessionUserJson, extra: 1 } })).toContain(
      '/user must NOT have unevaluated properties: extra',
    )
    expect(errorsOf('CreatedMcpToken', { ...fx.createdTokenJson, extra: 1 })).toEqual(['/ must NOT have unevaluated properties: extra'])
    // A composed object still takes the properties of every part.
    expect(errorsOf('CreatedMcpToken', fx.createdTokenJson)).toEqual([])
  })
})

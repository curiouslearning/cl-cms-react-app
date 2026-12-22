import { ApiError } from './errors'
import { activationBlockedOf, contentVersionFailureOf, engineLinkedOf, proposalReplacedOf, referencedCountOf, saveFailureOf } from './schemaErrors'

describe('reading refusals (spec 013, research R3)', () => {
  it('reads how many contents use an item from a 409 REFERENCED (contract §7.2)', () => {
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED', details: { contentCount: 3 } }))).toBe(3)
  })

  it('answers null for anything else, or a REFERENCED without a usable count', () => {
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'CONFLICT', details: { contentCount: 3 } }))).toBeNull()
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED', details: { contentCount: 'x' } }))).toBeNull()
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED' }))).toBeNull()
    expect(referencedCountOf(new Error('x'))).toBeNull()
  })
})

describe('proposalReplacedOf (Git Issue 119)', () => {
  it('is true only for a 409 SCHEMA_PROPOSAL_REPLACED', () => {
    expect(proposalReplacedOf(new ApiError('Replaced', 409, { code: 'SCHEMA_PROPOSAL_REPLACED' }))).toBe(true)
    expect(proposalReplacedOf(new ApiError('Replaced', 409, { code: 'CONFLICT' }))).toBe(false)
    expect(proposalReplacedOf(new ApiError('Gone', 404, { code: 'NOT_FOUND' }))).toBe(false)
    expect(proposalReplacedOf(new Error('x'))).toBe(false)
  })
})

describe('saveFailureOf (spec 013, contract §7.2)', () => {
  const error = (code: string, details: unknown, status = 409) => new ApiError('refused', status, { code, details })

  it('reads a 422 SCHEMA_DEFINITION_INVALID with its problems and suggestion', () => {
    const suggestion = { latest: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] }
    const failure = saveFailureOf(
      error('SCHEMA_DEFINITION_INVALID', { errors: [{ code: 'DEPTH_EXCEEDED', severity: 'error', message: 'too deep' }], warnings: [], versionSuggestion: suggestion }, 422),
    )
    expect(failure).toEqual({
      kind: 'definition-invalid',
      errors: [{ code: 'DEPTH_EXCEEDED', severity: 'error', message: 'too deep' }],
      warnings: [],
      versionSuggestion: suggestion,
    })
  })

  it('reads the three conflicts with their details', () => {
    expect(saveFailureOf(error('SCHEMA_REVISION_CONFLICT', { latestRevision: 4 }))).toEqual({ kind: 'revision-conflict', latestRevision: 4 })
    expect(saveFailureOf(error('SCHEMA_VERSION_TAKEN', { revision: 2 }))).toEqual({ kind: 'version-taken', revision: 2 })
    expect(saveFailureOf(error('SCHEMA_VERSION_NOT_GREATER', { latestSchemaVersion: '3.0.0', suggested: '4.0.0' }))).toEqual({
      kind: 'version-not-greater',
      latestSchemaVersion: '3.0.0',
      suggested: '4.0.0',
    })
  })

  it('tolerates missing or malformed details, and answers null for other errors', () => {
    expect(saveFailureOf(error('SCHEMA_VERSION_TAKEN', undefined))).toEqual({ kind: 'version-taken', revision: null })
    expect(saveFailureOf(error('SCHEMA_DEFINITION_INVALID', { errors: 'x' }, 422))).toEqual({ kind: 'definition-invalid', errors: [], warnings: [], versionSuggestion: null })
    expect(saveFailureOf(error('NOT_FOUND', {}, 404))).toBeNull()
    expect(saveFailureOf(new Error('x'))).toBeNull()
  })
})

describe('contentVersionFailureOf (contract v5 §7.2)', () => {
  const error = (code: string, details?: unknown) => new ApiError('refused', 422, { code, details })
  it('reads the content-version refusals with their details, and nothing else', () => {
    expect(contentVersionFailureOf(error('SCHEMA_REVISION_UNKNOWN', { schemaRevision: 7 }))).toEqual({ kind: 'schema-revision-unknown', schemaRevision: 7 })
    expect(contentVersionFailureOf(error('CONTENT_VERSION_UNKNOWN', { contentVersionId: 'v9' }))).toEqual({ kind: 'content-version-unknown', contentVersionId: 'v9' })
    expect(contentVersionFailureOf(error('CONTENT_VERSION_MISSING', { schemaRevision: 3 }))).toEqual({ kind: 'content-version-missing', schemaRevision: 3 })
    expect(contentVersionFailureOf(error('CONTENT_VERSION_MISSING'))).toEqual({ kind: 'content-version-missing', schemaRevision: null })
    expect(contentVersionFailureOf(error('CONTENT_INVALID'))).toBeNull()
    expect(contentVersionFailureOf(new Error('x'))).toBeNull()
  })
})

describe('activationBlockedOf (contract v5 §8.1a)', () => {
  it('reads the blocking contents of a 409 ACTIVATION_BLOCKED, and nothing else', () => {
    const blocking = [{ contentId: 'c1', name: 'English', langCode: 'en', reason: 'previous-release-edit' }]
    expect(activationBlockedOf(new ApiError('Blocked', 409, { code: 'ACTIVATION_BLOCKED', details: { revision: 2, blocking } }))).toEqual({ revision: 2, blocking })
    expect(activationBlockedOf(new ApiError('Blocked', 409, { code: 'ACTIVATION_BLOCKED' }))).toEqual({ revision: null, blocking: [] })
    expect(activationBlockedOf(new ApiError('Other', 409, { code: 'SCHEMA_VERSION_TAKEN' }))).toBeNull()
  })
})

describe('engineLinkedOf (spec 053; API spec 040)', () => {
  it('reads a 409 ENGINE_ALREADY_LINKED with the engine and the app holding it', () => {
    const error = new ApiError('Linked', 409, { code: 'ENGINE_ALREADY_LINKED', details: { engineSlug: 'ftm', appId: 'a1', appName: 'Other' } })
    expect(engineLinkedOf(error)).toEqual({ engineSlug: 'ftm', appId: 'a1', appName: 'Other' })
  })

  it('tolerates null or missing app details, and answers null for anything else', () => {
    expect(engineLinkedOf(new ApiError('Linked', 409, { code: 'ENGINE_ALREADY_LINKED', details: { engineSlug: 'ftm', appId: null, appName: null } }))).toEqual({
      engineSlug: 'ftm',
      appId: null,
      appName: null,
    })
    expect(engineLinkedOf(new ApiError('Linked', 409, { code: 'ENGINE_ALREADY_LINKED' }))).toBeNull()
    expect(engineLinkedOf(new ApiError('Taken', 409, { code: 'CONFLICT', details: { engineSlug: 'ftm' } }))).toBeNull()
    expect(engineLinkedOf(new Error('x'))).toBeNull()
  })
})

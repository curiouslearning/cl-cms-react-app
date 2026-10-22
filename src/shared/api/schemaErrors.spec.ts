import { ApiError } from './errors'
import { referencedCountOf, saveFailureOf } from './schemaErrors'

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

describe('saveFailureOf (spec 013, contract §7.2)', () => {
  const error = (code: string, details: unknown, status = 409) => new ApiError('refused', status, { code, details })

  it('reads a 422 SCHEMA_DEFINITION_INVALID with its problems and suggestion', () => {
    const suggestion = { current: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] }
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
    expect(saveFailureOf(error('SCHEMA_REVISION_CONFLICT', { currentRevision: 4 }))).toEqual({ kind: 'revision-conflict', currentRevision: 4 })
    expect(saveFailureOf(error('SCHEMA_VERSION_TAKEN', { revision: 2 }))).toEqual({ kind: 'version-taken', revision: 2 })
    expect(saveFailureOf(error('SCHEMA_VERSION_NOT_GREATER', { currentSchemaVersion: '3.0.0', suggested: '4.0.0' }))).toEqual({
      kind: 'version-not-greater',
      currentSchemaVersion: '3.0.0',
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

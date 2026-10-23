import { ApiError } from '../../errors'
import { requireDefinition, shapeIssues } from './shape'

const base = { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [] }, definitions: {} }
const withField = (node: unknown) => ({ ...base, root: { type: 'object', fields: [{ key: 'k', required: false, node }] } })

describe('definition shape (contract §7.1: 400 VALIDATION_ERROR)', () => {
  it('accepts a well-formed definition of every node type', () => {
    const nodes = [
      { type: 'string', minLength: 0, maxLength: 3, pattern: 'a', default: 'a', pickFrom: ['grapheme'], title: 'T', description: 'D' },
      { type: 'integer', minimum: 0, maximum: 1, default: 1 },
      { type: 'number', minimum: 0.5, default: 1.5 },
      { type: 'boolean', default: true },
      { type: 'enum', values: ['a', 1, false], default: 'a' },
      { type: 'object', fields: [] },
      { type: 'map', values: { type: 'string' } },
      { type: 'array', items: { type: 'boolean' }, minItems: 0, maxItems: 2 },
      { type: 'reference', to: ['sound'] },
      { type: 'union', options: [{ type: 'string', pattern: 'x' }, { type: 'integer', minimum: 1 }, { type: 'boolean' }], default: 2 },
      { type: 'ref', definition: 'x', pickFrom: ['audio'] },
      { type: 'raw', schema: { format: 'email' } },
    ]
    for (const node of nodes) expect(shapeIssues(withField(node))).toEqual([])
  })

  it('names unknown types, unknown keys and wrong value types with Zod-style paths', () => {
    expect(shapeIssues(withField({ type: 'tuple' }))).toEqual([
      { path: ['root', 'fields', 0, 'node', 'type'], message: expect.stringContaining("received 'tuple'") },
    ])
    expect(shapeIssues(withField({ type: 'string', minLenght: 1 }))).toEqual([
      { path: ['root', 'fields', 0, 'node'], message: "Unrecognized key(s) in object: 'minLenght'" },
    ])
    expect(shapeIssues(withField({ type: 'array', items: { type: 'string' }, minItems: -1 }))).toEqual([
      { path: ['root', 'fields', 0, 'node', 'minItems'], message: 'Number must be greater than or equal to 0' },
    ])
    expect(shapeIssues(withField({ type: 'integer', default: 1.5 }))[0]?.path).toEqual(['root', 'fields', 0, 'node', 'default'])
    expect(shapeIssues(withField({ type: 'raw', schema: {}, title: 'x' }))[0]?.message).toContain("'title'")
    expect(shapeIssues(withField({ type: 'string', title: '' }))[0]?.message).toContain('at least 1')
    expect(shapeIssues({ ...base, root: { type: 'array', items: { type: 'string' } } })).toEqual([
      { path: ['root', 'type'], message: expect.stringContaining("Expected 'object' | 'map'") },
    ])
    expect(shapeIssues({ ...base, format: 'x' })[0]?.path).toEqual(['format'])
    expect(shapeIssues(withField({ type: 'reference', to: ['letter'] }))[0]?.path).toEqual(['root', 'fields', 0, 'node', 'to', 0])
    expect(shapeIssues(withField({ type: 'string', pickFrom: ['colour'] }))[0]?.path).toEqual(['root', 'fields', 0, 'node', 'pickFrom', 0])
    expect(shapeIssues({ ...base, root: { type: 'object', fields: [{ node: { type: 'string' } }] } })[0]).toEqual({
      path: ['root', 'fields', 0, 'key'],
      message: 'Required',
    })
  })

  it('refuses with a 400 VALIDATION_ERROR whose paths start at the request body', () => {
    const error: unknown = (() => {
      try {
        return requireDefinition(withField({ type: 'nope' }))
      } catch (e) {
        return e
      }
    })()
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      details: [{ path: ['definition', 'root', 'fields', 0, 'node', 'type'], message: expect.any(String) }],
    })
    expect(requireDefinition(base)).toEqual(base)
  })
})

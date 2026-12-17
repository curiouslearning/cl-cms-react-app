import type { Definition, DefinitionNode, Field } from '../../types'
import ftmDefinition from '../fixtures/ftm-definition.json'
import { decode } from '../../http/decode'
import { definition as decodeDefinition } from '../../http/schemaDto'
import { checkDefinition } from './checks'

const ftm = decode(decodeDefinition, ftmDefinition)

const def = (fields: Field[], definitions: Definition['definitions'] = {}, schemaVersion = '1.0.0'): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields },
  definitions,
})
const f = (key: string, node: DefinitionNode, required = false): Field => ({ key, required, node })
const codes = (d: Definition) => checkDefinition(d).errors.map((e) => e.code)

/** An array of objects nested `levels` arrays deep (each array of objects adds 2 levels). */
function nested(levels: number): DefinitionNode {
  let node: DefinitionNode = { type: 'string' }
  for (let i = 0; i < levels; i += 1) node = { type: 'object', fields: [f('child', node)] }
  return node
}

describe('definition checks (contract §3, §7.1)', () => {
  it('passes a clean definition with no problem', () => {
    expect(checkDefinition(def([f('a', { type: 'string' })]))).toEqual({ errors: [], warnings: [] })
  })

  it('reports the FTM 2.1.0 import with exactly the contract’s warnings and no error (§3.2)', () => {
    const { errors, warnings } = checkDefinition(ftm)
    expect(errors).toEqual([])
    expect(warnings.map((w) => [w.code, w.path, w.at, w.depth])).toEqual([
      ['NESTING_DEEP', '/Levels/[]/LevelMeta', '/definitions/levelMeta', 4],
      ['NESTING_DEEP', '/Levels/[]/Puzzles', '/definitions/level/fields/1/node', 4],
      ['NESTED_OBJECT_LISTS', '/Levels/[]/Puzzles', '/definitions/level/fields/1/node', 4],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]', '/definitions/puzzle', 5],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]/prompt', '/definitions/prompt', 6],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]/targetstones', '/definitions/puzzle/fields/2/node', 6],
      ['NESTED_OBJECT_LISTS', '/Levels/[]/Puzzles/[]/targetstones', '/definitions/puzzle/fields/2/node', 6],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]/targetstones/[]', '/definitions/stone', 7],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]/foilstones', '/definitions/puzzle/fields/3/node', 6],
      ['NESTED_OBJECT_LISTS', '/Levels/[]/Puzzles/[]/foilstones', '/definitions/puzzle/fields/3/node', 6],
      ['NESTING_DEEP', '/Levels/[]/Puzzles/[]/foilstones/[]', '/definitions/stone', 7],
    ])
    expect(warnings.find((w) => w.code === 'NESTED_OBJECT_LISTS')?.severity).toBe('strong-warning')
  })

  it('refuses a container at depth 9 (DEPTH_EXCEEDED) and allows depth 8 with warnings', () => {
    expect(codes(def([f('a', nested(7))]))).toEqual([])
    const deep = checkDefinition(def([f('a', nested(8))]))
    expect(deep.errors).toEqual([expect.objectContaining({ code: 'DEPTH_EXCEEDED', depth: 9, path: '/a/child/child/child/child/child/child/child', at: expect.stringMatching(/^\/root\/fields\/0\/node/) })])
    expect(deep.warnings.filter((w) => w.code === 'NESTING_DEEP').map((w) => w.depth)).toEqual([4, 5, 6, 7, 8, 9])
  })

  it('measures a definition where it is used, through refs, and refuses cycles', () => {
    const shallow = def([f('a', { type: 'ref', definition: 'box' })], { box: { type: 'object', fields: [f('x', { type: 'string' })] } })
    expect(checkDefinition(shallow)).toEqual({ errors: [], warnings: [] })
    const cycle = def([f('tree', { type: 'ref', definition: 'node' })], { node: { type: 'object', fields: [f('children', { type: 'array', items: { type: 'ref', definition: 'node' } })] } })
    expect(checkDefinition(cycle).errors).toEqual([expect.objectContaining({ code: 'DEFINITION_CYCLE', path: '/tree/children/[]', at: '/definitions/node/fields/0/node/items' })])
  })

  it('reports keys, ranges, defaults, enums, unions, references and picker hints', () => {
    expect(codes(def([f('a', { type: 'string' }), f('a', { type: 'string' })]))).toEqual(['KEY_DUPLICATE'])
    expect(codes(def([f('', { type: 'string' }), f('x'.repeat(201), { type: 'string' }), f('tab\there', { type: 'string' })]))).toEqual(['KEY_INVALID', 'KEY_INVALID', 'KEY_INVALID'])
    expect(codes(def([f('Select your player', { type: 'string' }), f('x'.repeat(200), { type: 'string' })]))).toEqual([])
    expect(codes(def([f('a', { type: 'string', minLength: 3, maxLength: 2 }), f('b', { type: 'integer', minimum: 2, maximum: 1 }), f('c', { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 1 })]))).toEqual(['RANGE_INVALID', 'RANGE_INVALID', 'RANGE_INVALID'])
    expect(codes(def([f('a', { type: 'string', minLength: 2, default: 'a' }), f('b', { type: 'enum', values: ['x'], default: 'y' }), f('c', { type: 'union', options: [{ type: 'integer' }, { type: 'boolean' }], default: 'z' }), f('d', { type: 'integer', maximum: 1, default: 2 })]))).toEqual(['DEFAULT_INVALID', 'DEFAULT_INVALID', 'DEFAULT_INVALID', 'DEFAULT_INVALID'])
    expect(codes(def([f('a', { type: 'enum', values: [] }), f('b', { type: 'enum', values: ['x', 'x'] }), f('c', { type: 'enum', values: [1, '1'] })]))).toEqual(['ENUM_INVALID', 'ENUM_INVALID'])
    expect(codes(def([f('a', { type: 'union', options: [{ type: 'string' }] }), f('b', { type: 'union', options: [{ type: 'string' }, { type: 'string' }] })]))).toEqual(['UNION_INVALID', 'UNION_INVALID'])
    expect(codes(def([f('a', { type: 'reference', to: [] }), f('b', { type: 'reference', to: ['word', 'word'] })]))).toEqual(['REFERENCE_TYPES_INVALID', 'REFERENCE_TYPES_INVALID'])
    expect(codes(def([f('a', { type: 'string', pickFrom: [] }), f('b', { type: 'ref', definition: 'box', pickFrom: ['audio'] })], { box: { type: 'object', fields: [] } }))).toEqual(['PICK_FROM_INVALID', 'PICK_FROM_INVALID'])
  })

  it('words a reference’s kinds problems as the API does (review of #114)', () => {
    const messages = (to: Extract<DefinitionNode, { type: 'reference' }>['to']) => checkDefinition(def([f('a', { type: 'reference', to })])).errors.map((e) => e.message)
    expect(messages([])).toEqual(['A reference must allow at least one kind'])
    expect(messages(['syllable', 'sentence', 'syllable'])).toEqual(['The reference kind "syllable" is listed more than once'])
  })

  it('reports invalid and unsafe patterns, also in union options and raw fragments', () => {
    expect(codes(def([f('a', { type: 'string', pattern: '(' }), f('b', { type: 'union', options: [{ type: 'string', pattern: '(a+)+' }, { type: 'number' }] }), f('c', { type: 'raw', schema: { type: 'object', patternProperties: { '(x|xy)*': { type: 'string' } } } })]))).toEqual(['PATTERN_INVALID', 'PATTERN_UNSAFE', 'PATTERN_UNSAFE'])
  })

  it('reports definitions: unknown, badly named, unused; and the schema version', () => {
    const { errors, warnings } = checkDefinition(def([f('a', { type: 'ref', definition: 'missing' })], { 'bad-name': { type: 'string' }, spare: { type: 'string' } }, 'v2'))
    expect(errors.map((e) => [e.code, e.at ?? null])).toEqual([
      ['SCHEMA_VERSION_INVALID', null],
      ['DEFINITION_UNKNOWN', '/root/fields/0/node'],
      ['DEFINITION_NAME_INVALID', '/definitions/bad-name'],
    ])
    expect(warnings.map((w) => [w.code, w.at])).toEqual([['DEFINITION_UNUSED', '/definitions/bad-name'], ['DEFINITION_UNUSED', '/definitions/spare']])
    expect(errors.find((e) => e.code === 'SCHEMA_VERSION_INVALID')?.path).toBeUndefined()
  })

  it('checks raw fragments: references are not allowed, they must compile, their $refs must exist', () => {
    expect(codes(def([f('a', { type: 'raw', schema: { type: 'object', 'x-cms-ref': ['grapheme'] } })]))).toContain('RAW_INVALID')
    expect(codes(def([f('a', { type: 'raw', schema: { type: 'strin' } })]))).toEqual(['RAW_INVALID'])
    expect(codes(def([f('a', { type: 'raw', schema: { $ref: '#/$defs/nope' } })]))).toEqual(['DEFINITION_UNKNOWN'])
    expect(checkDefinition(def([f('a', { type: 'raw', schema: { $ref: '#/$defs/s' } })], { s: { type: 'string' } }))).toEqual({ errors: [], warnings: [] })
  })

  it('refuses a definition over 5,000 nodes or 200 named definitions (TOO_LARGE)', () => {
    const many = Array.from({ length: 5001 }, (_, i) => f(`k${String(i)}`, { type: 'boolean' }))
    expect(codes(def(many))).toEqual(['TOO_LARGE'])
    const named = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`d${String(i)}`, { type: 'boolean' } as const]))
    expect(codes(def([], named))).toEqual(['TOO_LARGE'])
  })
})

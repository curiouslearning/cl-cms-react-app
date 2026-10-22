import type { Definition, DefinitionNode, Field } from '../../types'
import { suggestVersion, understatement } from './versioning'

const f = (key: string, node: DefinitionNode, required = false): Field => ({ key, required, node })
const def = (fields: Field[], definitions: Definition['definitions'] = {}, schemaVersion = '3.1.4'): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields },
  definitions,
})

/** The codes of a change from `a` to `b` of one field `x`. */
function change(a: DefinitionNode, b: DefinitionNode) {
  const s = suggestVersion(def([f('x', a)]), def([f('x', b)]))
  return { bump: s.bump, breaking: s.breakingChanges.map((c) => c.code), additive: s.additiveChanges.map((c) => c.code) }
}

describe('version suggestion (contract §3.4)', () => {
  it('suggests 1.0.0 for an app without a version, and the current version when nothing changed', () => {
    expect(suggestVersion(null, def([]))).toEqual({ current: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] })
    expect(suggestVersion(def([f('a', { type: 'string' })]), def([f('a', { type: 'string' })], {}, '9.9.9'))).toEqual({
      current: '3.1.4', bump: 'none', suggested: '3.1.4', breakingChanges: [], additiveChanges: [],
    })
  })

  it('suggests a patch for annotation-only changes: titles, defaults, picker hints, order, renamed definitions', () => {
    const before = def([f('a', { type: 'ref', definition: 'audio' }), f('b', { type: 'string' })], { audio: { type: 'string' } })
    for (const after of [
      def([f('a', { type: 'ref', definition: 'audio', title: 'Audio' }), f('b', { type: 'string' })], { audio: { type: 'string' } }),
      def([f('b', { type: 'string' }), f('a', { type: 'ref', definition: 'audio' })], { audio: { type: 'string' } }),
      def([f('a', { type: 'ref', definition: 'sound' }), f('b', { type: 'string', default: 'x', pickFrom: ['word'] })], { sound: { type: 'string' } }),
    ]) {
      expect(suggestVersion(before, after)).toMatchObject({ bump: 'patch', suggested: '3.1.5', breakingChanges: [], additiveChanges: [] })
    }
  })

  it('finds every breaking change and suggests the next major', () => {
    expect(suggestVersion(def([f('a', { type: 'string' }), f('b', { type: 'string' })]), def([f('b', { type: 'string' }, true), f('c', { type: 'string' }, true)]))).toMatchObject({
      bump: 'major',
      suggested: '4.0.0',
      breakingChanges: [
        { code: 'FIELD_NOW_REQUIRED', path: '/b', at: '/root/fields/0/node' },
        { code: 'REQUIRED_FIELD_ADDED', path: '/c', at: '/root/fields/1/node' },
        { code: 'FIELD_REMOVED', path: '/a' },
      ],
    })
    expect(change({ type: 'string' }, { type: 'integer' }).breaking).toEqual(['TYPE_CHANGED'])
    expect(change({ type: 'number' }, { type: 'integer' }).breaking).toEqual(['TYPE_CHANGED'])
    expect(change({ type: 'union', options: [{ type: 'string' }, { type: 'number' }] }, { type: 'string' }).breaking).toEqual(['TYPE_CHANGED'])
    expect(change({ type: 'string' }, { type: 'reference', to: ['grapheme'] }).breaking).toEqual(['TYPE_CHANGED'])
    expect(change({ type: 'enum', values: ['a'] }, { type: 'string', minLength: 1 }).breaking).toEqual(['TYPE_CHANGED'])
    expect(change({ type: 'map', values: { type: 'string' } }, { type: 'object', fields: [] }).breaking).toEqual(['MAP_CLOSED'])
    expect(change({ type: 'string', minLength: 1, maxLength: 9 }, { type: 'string', minLength: 2, maxLength: 8 }).breaking).toEqual(['CONSTRAINT_TIGHTENED', 'CONSTRAINT_TIGHTENED'])
    expect(change({ type: 'integer' }, { type: 'integer', minimum: 0 }).breaking).toEqual(['CONSTRAINT_TIGHTENED'])
    expect(change({ type: 'array', items: { type: 'string' } }, { type: 'array', items: { type: 'string' }, maxItems: 3 }).breaking).toEqual(['CONSTRAINT_TIGHTENED'])
    expect(change({ type: 'union', options: [{ type: 'string' }, { type: 'integer', maximum: 5 }] }, { type: 'union', options: [{ type: 'string' }, { type: 'integer', maximum: 4 }] }).breaking).toEqual(['CONSTRAINT_TIGHTENED'])
    expect(change({ type: 'string', pattern: 'a' }, { type: 'string', pattern: 'b' }).breaking).toEqual(['PATTERN_CHANGED'])
    expect(change({ type: 'enum', values: ['a', 'b'] }, { type: 'enum', values: ['a'] }).breaking).toEqual(['ENUM_VALUE_REMOVED'])
    expect(change({ type: 'union', options: [{ type: 'string' }, { type: 'number' }] }, { type: 'union', options: [{ type: 'string' }, { type: 'boolean' }] })).toEqual({
      bump: 'major', breaking: ['UNION_OPTION_REMOVED'], additive: ['UNION_OPTION_ADDED'],
    })
    expect(change({ type: 'reference', to: ['grapheme', 'word'] }, { type: 'reference', to: ['grapheme'] }).breaking).toEqual(['REFERENCE_KIND_REMOVED'])
    expect(change({ type: 'raw', schema: { format: 'email' } }, { type: 'raw', schema: { format: 'uri' } }).breaking).toEqual(['RAW_CHANGED'])
    expect(change({ type: 'string' }, { type: 'raw', schema: { type: 'string' } }).breaking).toEqual(['RAW_CHANGED'])
  })

  it('finds every additive change and suggests the next minor', () => {
    expect(suggestVersion(def([f('a', { type: 'string' }, true)]), def([f('a', { type: 'string' }), f('b', { type: 'string' })]))).toMatchObject({
      bump: 'minor',
      suggested: '3.2.0',
      additiveChanges: [{ code: 'FIELD_NOW_OPTIONAL', path: '/a' }, { code: 'OPTIONAL_FIELD_ADDED', path: '/b' }],
    })
    expect(change({ type: 'integer' }, { type: 'number' }).additive).toEqual(['TYPE_WIDENED'])
    expect(change({ type: 'string', minLength: 1 }, { type: 'union', options: [{ type: 'string' }, { type: 'number' }] }).additive).toEqual(['TYPE_WIDENED'])
    expect(change({ type: 'enum', values: ['a'] }, { type: 'string' }).additive).toEqual(['TYPE_WIDENED'])
    expect(change({ type: 'object', fields: [] }, { type: 'map', values: { type: 'string' } }).additive).toEqual(['TYPE_WIDENED'])
    expect(change({ type: 'string', minLength: 2, pattern: 'x' }, { type: 'string', minLength: 1 }).additive).toEqual(['CONSTRAINT_LOOSENED', 'CONSTRAINT_LOOSENED'])
    expect(change({ type: 'enum', values: ['a'] }, { type: 'enum', values: ['a', 'b'] }).additive).toEqual(['ENUM_VALUE_ADDED'])
    expect(change({ type: 'reference', to: ['sound'] }, { type: 'reference', to: ['sound', 'word'] }).additive).toEqual(['REFERENCE_KIND_ADDED'])
    expect(change({ type: 'reference', to: ['sound'] }, { type: 'reference', to: ['sound', 'word'] }).bump).toBe('minor')
  })

  it('compares expanded definitions: a change inside a used definition is reported at its use path and new location', () => {
    const before = def([f('levels', { type: 'array', items: { type: 'ref', definition: 'level' } })], { level: { type: 'object', fields: [f('n', { type: 'integer' })] } })
    const after = def([f('levels', { type: 'array', items: { type: 'ref', definition: 'level' } })], { level: { type: 'object', fields: [f('n', { type: 'string' })] } })
    expect(suggestVersion(before, after).breakingChanges).toEqual([
      { code: 'TYPE_CHANGED', path: '/levels/[]/n', at: '/definitions/level/fields/0/node', message: 'The type changed from integer to string.' },
    ])
  })

  it('lists removals after the other changes, in pre-order of the old definition', () => {
    const before = def([
      f('a', { type: 'string' }),
      f('b', { type: 'object', fields: [f('c', { type: 'string' }), f('d', { type: 'string' })] }),
      f('m', { type: 'map', values: { type: 'object', fields: [f('v', { type: 'string' })] }, fields: [f('named', { type: 'string' })] }),
    ])
    const after = def([
      f('m', { type: 'map', values: { type: 'object', fields: [] } }),
      f('b', { type: 'object', fields: [f('d', { type: 'string', pattern: 'x' })] }),
    ])
    const s = suggestVersion(before, after)
    expect(s.breakingChanges.map((c) => [c.code, c.path, c.at])).toEqual([
      ['PATTERN_CHANGED', '/b/d', '/root/fields/1/node/fields/0/node'],
      ['FIELD_REMOVED', '/a', undefined],
      ['FIELD_REMOVED', '/b/c', undefined],
      ['FIELD_REMOVED', '/m/named', undefined],
      ['FIELD_REMOVED', '/m/{}/v', undefined],
    ])
    expect(s).toMatchObject({ bump: 'major', suggested: '4.0.0', additiveChanges: [] })
  })

  it('drops a pre-release suffix of the current version', () => {
    const s = suggestVersion(def([], {}, '2.0.0-beta.1'), def([f('a', { type: 'string' })]))
    expect(s).toMatchObject({ current: '2.0.0-beta.1', bump: 'minor', suggested: '2.1.0' })
  })

  it('warns when a greater version bumps less than suggested (SCHEMA_VERSION_UNDERSTATES_CHANGE)', () => {
    const major = suggestVersion(def([f('a', { type: 'string' })]), def([]))
    expect(understatement(major, '3.2.0')).toMatchObject({ code: 'SCHEMA_VERSION_UNDERSTATES_CHANGE', severity: 'warning' })
    expect(understatement(major, '3.2.0')?.path).toBeUndefined()
    expect(understatement(major, '4.0.0')).toBeNull()
    expect(understatement(major, '3.0.0')).toBeNull() // not greater: refused on save instead
    expect(understatement(suggestVersion(null, def([])), '1.0.0')).toBeNull()
  })
})

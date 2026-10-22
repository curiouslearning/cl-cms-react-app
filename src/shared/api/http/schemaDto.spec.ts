import { decode, DecodeError } from './decode'
import { checkResult, definition, definitionNode, importResult, problem, schemaVersion, schemaVersionSummary } from './schemaDto'

const suggestion = { latest: '2.1.0', bump: 'major', suggested: '3.0.0', breakingChanges: [{ code: 'TYPE_CHANGED', path: '/a', at: '/root/fields/0/node', message: 'm' }], additiveChanges: [] }

const everyType = {
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: {
    type: 'object',
    title: 'Root',
    fields: [
      { key: 'Select your player', required: true, node: { type: 'string', minLength: 1, maxLength: 9, pattern: '^a', default: 'a', pickFrom: ['grapheme', 'audio'] } },
      { key: 'i', required: false, node: { type: 'integer', minimum: 0, maximum: 3, default: 1 } },
      { key: 'n', required: false, node: { type: 'number', minimum: 0.5 } },
      { key: 'b', required: false, node: { type: 'boolean', default: false } },
      { key: 'e', required: false, node: { type: 'enum', values: ['a', 1, true], default: 1 } },
      { key: 'm', required: false, node: { type: 'map', values: { type: 'ref', definition: 'audio' }, fields: [{ key: 'x', required: false, node: { type: 'boolean' } }] } },
      { key: 'l', required: false, node: { type: 'array', minItems: 1, maxItems: 4, items: { type: 'reference', to: ['sound', 'word'] } } },
      { key: 'u', required: false, node: { type: 'union', options: [{ type: 'string', pattern: '^x' }, { type: 'integer', minimum: 0 }, { type: 'number' }, { type: 'boolean' }], default: 'x' } },
      { key: 'r', required: false, node: { type: 'raw', schema: { type: 'string', format: 'email' } } },
    ],
  },
  definitions: { audio: { type: 'string', pattern: '^https?://' }, level: { type: 'object', fields: [] } },
}

describe('schema DTOs (spec 013, contract v4)', () => {
  it('decodes a definition with every node type, keeping keys, values and order exactly', () => {
    const decoded = decode(definition, everyType)
    expect(decoded).toEqual(everyType)
    expect(Object.keys(decoded.definitions)).toEqual(['audio', 'level'])
  })

  it('leaves absent options absent (no undefined keys) and defaults a missing required flag to false', () => {
    const node = decode(definitionNode, { type: 'object', fields: [{ key: 'k', node: { type: 'string' } }] })
    expect(node).toEqual({ type: 'object', fields: [{ key: 'k', required: false, node: { type: 'string' } }] })
    expect(Object.keys(node.type === 'object' ? (node.fields[0]?.node ?? {}) : {})).toEqual(['type'])
  })

  it('refuses unknown node types, unknown reference kinds and a root that is not an object or map', () => {
    expect(() => decode(definitionNode, { type: 'tuple' })).toThrow(DecodeError)
    expect(() => decode(definitionNode, { type: 'reference', to: ['letter'] })).toThrow('$.to[0]')
    expect(() => decode(definitionNode, { type: 'integer', minimum: 1.5 })).toThrow('an integer')
    expect(() => decode(definition, { ...everyType, root: { type: 'string' } })).toThrow('an object or map node')
    expect(() => decode(definition, { ...everyType, format: 'other' })).toThrow('$.format')
  })

  it('decodes problems, reading an unknown severity as a warning', () => {
    expect(decode(problem, { code: 'NESTING_DEEP', severity: 'warning', message: 'm', path: '/a/[]', at: '/root', depth: 4 })).toEqual({
      code: 'NESTING_DEEP',
      severity: 'warning',
      message: 'm',
      path: '/a/[]',
      at: '/root',
      depth: 4,
    })
    expect(decode(problem, { code: 'X', severity: 'fatal', message: 'm' })).toEqual({ code: 'X', severity: 'warning', message: 'm' })
  })

  it('decodes versions, check results and import results', () => {
    const summary = {
      id: 'v1', appId: 'a', revision: 2, schemaVersion: '3.0.0', source: 'builder', sourceUrl: null,
      createdAt: '2026-10-22T10:00:00.000Z', createdBy: 'admin@x.org', contentCount: 1, missingContentCount: 0, active: true, latest: true,
    }
    expect(decode(schemaVersionSummary, summary)).toEqual(summary)
    const version = { ...summary, definition: everyType, compiled: { type: 'object' }, publicSchema: { type: 'object' }, warnings: [], versionSuggestion: suggestion }
    expect(decode(schemaVersion, version)).toEqual(version)
    const check = { ok: false, errors: [{ code: 'DEPTH_EXCEEDED', severity: 'error', message: 'm', depth: 9 }], warnings: [], compiled: null, publicSchema: null, versionSuggestion: suggestion }
    expect(decode(checkResult, check)).toEqual(check)
    const imported = { ...check, definition: everyType, source: 'import-app-url', sourceUrl: 'https://x.org/content-schema.json' }
    expect(decode(importResult, imported)).toEqual(imported)
    expect(() => decode(checkResult, { ...check, versionSuggestion: { ...suggestion, bump: 'huge' } })).toThrow('bump')
  })
})

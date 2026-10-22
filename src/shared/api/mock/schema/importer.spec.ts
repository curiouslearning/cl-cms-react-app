import ftmDefinition from '../fixtures/ftm-definition.json'
import ftmSchema from '../fixtures/ftm-content-schema.json'
import starter from '../fixtures/ftm-english-starter.json'
import { authoringAjv } from './ajv'
import { compileDefinition } from './compile'
import { importJsonSchema } from './importer'

const doc = (properties: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  'x-schema-version': '1.0.0',
  type: 'object',
  additionalProperties: false,
  properties,
  ...extra,
})

const fieldNode = (properties: Record<string, unknown>, key = 'x') => {
  const { definition } = importJsonSchema(doc(properties, { $defs: { y: { type: 'string' } } }))
  return definition.root.type === 'object' ? definition.root.fields.find((f) => f.key === key)?.node : undefined
}

function mutate(change: (d: Record<string, unknown>) => void): unknown {
  const copy: Record<string, unknown> = structuredClone(starter)
  change(copy)
  return copy
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The starter's first level, to change in place. */
function level0(d: Record<string, unknown>): Record<string, unknown> {
  const levels = d['Levels']
  const first: unknown = Array.isArray(levels) ? levels[0] : undefined
  if (!isRecord(first)) throw new Error('no level')
  return first
}

/** The starter's first level's settings, to change in place. */
function meta(d: Record<string, unknown>): Record<string, unknown> {
  const value = level0(d)['LevelMeta']
  if (!isRecord(value)) throw new Error('no LevelMeta')
  return value
}

describe('import: JSON Schema → definition (contract §4)', () => {
  it('maps every modelled construct', () => {
    expect(fieldNode({ x: { type: 'string', title: 'T', minLength: 1, maxLength: 3, pattern: '^a', default: 'a', 'x-cms-source': ['grapheme', 'word'] } })).toEqual({
      type: 'string', title: 'T', minLength: 1, maxLength: 3, pattern: '^a', default: 'a', pickFrom: ['grapheme', 'word'],
    })
    expect(fieldNode({ x: { type: 'integer', minimum: 0, maximum: 5, default: 1 } })).toEqual({ type: 'integer', minimum: 0, maximum: 5, default: 1 })
    expect(fieldNode({ x: { type: 'number', minimum: 0.5 } })).toEqual({ type: 'number', minimum: 0.5 })
    expect(fieldNode({ x: { type: 'boolean', default: true } })).toEqual({ type: 'boolean', default: true })
    expect(fieldNode({ x: { enum: ['a', 'b'], default: 'a' } })).toEqual({ type: 'enum', values: ['a', 'b'], default: 'a' })
    expect(fieldNode({ x: { type: 'string', enum: ['a'] } })).toEqual({ type: 'enum', values: ['a'] })
    expect(fieldNode({ x: { const: 3 } })).toEqual({ type: 'enum', values: [3] })
    expect(fieldNode({ x: { anyOf: [{ type: 'string' }, { type: 'number', minimum: 0 }], default: 1 } })).toEqual({
      type: 'union', options: [{ type: 'string' }, { type: 'number', minimum: 0 }], default: 1,
    })
    expect(fieldNode({ x: { type: 'array', minItems: 1, items: { type: 'string' } } })).toEqual({ type: 'array', minItems: 1, items: { type: 'string' } })
    expect(fieldNode({ x: { type: 'object', additionalProperties: { type: 'string' } } })).toEqual({ type: 'map', values: { type: 'string' } })
    expect(fieldNode({ x: { type: 'object', additionalProperties: false, required: ['a b'], properties: { 'a b': { type: 'boolean' } } } })).toEqual({
      type: 'object', fields: [{ key: 'a b', required: true, node: { type: 'boolean' } }],
    })
    expect(fieldNode({ x: { title: 'T', $ref: '#/$defs/y', 'x-cms-source': 'audio' } })).toEqual({ type: 'ref', definition: 'y', title: 'T', pickFrom: ['audio'] })
    const reference = { type: 'object', 'x-cms-ref': ['sound', 'grapheme'], required: ['type', 'id'], additionalProperties: false, properties: { type: { enum: ['grapheme', 'sound'] }, id: { type: 'string' } } }
    expect(fieldNode({ x: reference })).toEqual({ type: 'reference', to: ['grapheme', 'sound'] })
  })

  it('keeps the smallest enclosing node of unmodelled validation as raw, naming the keywords (IMPORTED_AS_RAW)', () => {
    const { definition, warnings } = importJsonSchema(doc({ x: { type: 'string', format: 'email' }, y: { type: 'object', properties: { a: { type: 'string' } } }, z: { oneOf: [{ type: 'string' }, { type: 'number' }] } }))
    expect(definition.root.type === 'object' ? definition.root.fields.map((f) => f.node) : []).toEqual([
      { type: 'raw', schema: { type: 'string', format: 'email' } },
      { type: 'raw', schema: { type: 'object', properties: { a: { type: 'string' } } } },
      { type: 'raw', schema: { oneOf: [{ type: 'string' }, { type: 'number' }] } },
    ])
    expect(warnings).toEqual([
      { code: 'IMPORTED_AS_RAW', severity: 'warning', message: expect.stringContaining('type, format'), path: '/x', at: '/root/fields/0/node' },
      { code: 'IMPORTED_AS_RAW', severity: 'warning', message: expect.stringContaining('properties'), path: '/y', at: '/root/fields/1/node' },
      { code: 'IMPORTED_AS_RAW', severity: 'warning', message: expect.stringContaining('oneOf'), path: '/z', at: '/root/fields/2/node' },
    ])
  })

  it('drops pure annotations, unknown x-cms-source values and a top-level $id with a warning each', () => {
    const { definition, warnings } = importJsonSchema(doc({ x: { type: 'string', examples: ['a'], 'x-cms-source': ['grapheme', 'colour'] } }, { $id: 'https://x.org/s.json' }))
    expect(definition.root.type === 'object' ? definition.root.fields[0]?.node : null).toEqual({ type: 'string', pickFrom: ['grapheme'] })
    expect(warnings.map((w) => w.code)).toEqual(['IMPORT_DROPPED_ANNOTATION', 'IMPORT_DROPPED_ANNOTATION', 'IMPORT_DROPPED_ANNOTATION'])
    expect(warnings.map((w) => w.message).join(' ')).toMatch(/\$id.*colour.*examples|\$id.*examples|colour/)
  })

  it('keeps a missing x-schema-version as "" (reported by the checks) and a definition name as given', () => {
    const { definition } = importJsonSchema({ type: 'object', additionalProperties: false, properties: {}, $defs: { 'bad-name': { type: 'string' } } })
    expect(definition.schemaVersion).toBe('')
    expect(Object.keys(definition.definitions)).toEqual(['bad-name'])
  })

  it('refuses what it cannot import (422 IMPORT_FAILED)', () => {
    for (const input of [[], 'x', { $schema: 'http://json-schema.org/draft-07/schema#', type: 'object' }, { type: 'object', foo: 1 }, { type: 'string' }, { type: 'object' }]) {
      expect(() => importJsonSchema(input)).toThrow(expect.objectContaining({ status: 422, code: 'IMPORT_FAILED' }))
    }
  })

  describe('FTM 2.1.0 (contract §4 guarantee)', () => {
    const imported = importJsonSchema(ftmSchema)
    const original = authoringAjv().compile(ftmSchema)
    const roundTrip = authoringAjv().compile(compileDefinition(imported.definition).compiled)

    it('imports with no raw node and no warning, keeping the picker hints, as the committed fixture', () => {
      expect(imported.warnings).toEqual([])
      expect(JSON.stringify(imported.definition)).not.toContain('"raw"')
      expect(imported.definition).toEqual(ftmDefinition)
      expect(JSON.stringify(imported.definition)).toContain('"pickFrom":["grapheme","word"]')
    })

    const corpus: [string, unknown][] = [
      ['the starter document', starter],
      ['without title', mutate((d) => delete d['title'])],
      ['an empty title', mutate((d) => (d['title'] = ''))],
      ['RightToLeft as text', mutate((d) => (d['RightToLeft'] = 'no'))],
      ['an extra top-level key', mutate((d) => (d['extra'] = 1))],
      ['four praise words', mutate((d) => (d['FeedbackTexts'] = ['a', 'b', 'c', 'd']))],
      ['no praise words', mutate((d) => (d['FeedbackTexts'] = []))],
      ['a praise recording that is not a URL', mutate((d) => (d['FeedbackAudios'] = ['nope']))],
      ['an OtherAudios key with a URL', mutate((d) => (d['OtherAudios'] = { Hello: 'https://x.org/a.mp3' }))],
      ['an OtherAudios key without a URL', mutate((d) => (d['OtherAudios'] = { Hello: 'x' }))],
      ['a negative majversion', mutate((d) => (d['majversion'] = -1))],
      ['a fractional minversion', mutate((d) => (d['minversion'] = 1.5))],
      ['version as a number', mutate((d) => (d['version'] = 2))],
      ['version as a boolean', mutate((d) => (d['version'] = true))],
      ['no levels', mutate((d) => (d['Levels'] = []))],
      ['a level without puzzles', mutate((d) => delete level0(d)['Puzzles'])],
      ['an unknown prompt type', mutate((d) => (meta(d)['PromptType'] = 'Shown'))],
      ['PromptFadeout as "4"', mutate((d) => (meta(d)['PromptFadeout'] = '4'))],
      ['PromptFadeout as "4a"', mutate((d) => (meta(d)['PromptFadeout'] = '4a'))],
      ['an extra LevelMeta key', mutate((d) => (meta(d)['x'] = 1))],
    ]

    it.each(corpus)('gives the same verdict as the original for %s', (_name, document) => {
      expect(roundTrip(document)).toBe(original(document))
    })

    it('has both verdicts in the corpus', () => {
      const verdicts = corpus.map(([, d]) => original(d))
      expect(verdicts).toContain(true)
      expect(verdicts).toContain(false)
    })
  })
})

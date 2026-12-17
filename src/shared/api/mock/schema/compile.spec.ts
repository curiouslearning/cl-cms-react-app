import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Definition, DefinitionNode } from '../../types'
import { authoringAjv, publicAjv } from './ajv'
import { compileDefinition, UUID_PATTERN } from './compile'

const ID = '10000000-0000-4000-8000-000000000003'

function withRoot(fields: Definition['root']['fields'], definitions: Definition['definitions'] = {}): Definition {
  return { format: 'cms-definition/1', schemaVersion: '3.0.0', root: { type: 'object', title: 'Doc', description: 'The doc', fields: fields ?? [] }, definitions }
}

const single = (node: DefinitionNode) => {
  const { compiled, publicSchema } = compileDefinition(withRoot([{ key: 'x', required: false, node }]))
  const props = (schema: Record<string, unknown>) => {
    const p = schema['properties']
    return typeof p === 'object' && p !== null ? Reflect.get(p, 'x') : undefined
  }
  return { authoring: props(compiled), public: props(publicSchema), compiled, publicSchema }
}

describe('compiled schemas (contract §5)', () => {
  it('writes the top level: dialect, the root’s title and description, x-schema-version, the root keywords, $defs', () => {
    const { compiled } = compileDefinition(withRoot([{ key: 'Select your player', required: true, node: { type: 'string' } }], { audio: { type: 'string' } }))
    expect(compiled).toEqual({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: 'Doc',
      description: 'The doc',
      'x-schema-version': '3.0.0',
      type: 'object',
      required: ['Select your player'],
      additionalProperties: false,
      properties: { 'Select your player': { type: 'string' } },
      $defs: { audio: { type: 'string' } },
    })
  })

  it('compiles every primitive node with its constraints and picker hint', () => {
    expect(single({ type: 'string', title: 'T', minLength: 1, maxLength: 4, pattern: '^a', default: 'ab', pickFrom: ['grapheme'] }).authoring).toEqual({
      title: 'T', type: 'string', minLength: 1, maxLength: 4, pattern: '^a', default: 'ab', 'x-cms-source': 'grapheme',
    })
    expect(single({ type: 'string', pickFrom: ['grapheme', 'word'] }).authoring).toEqual({ type: 'string', 'x-cms-source': ['grapheme', 'word'] })
    expect(single({ type: 'string', pickFrom: ['grapheme'] }).public).toEqual({ type: 'string' })
    expect(single({ type: 'integer', minimum: 0, maximum: 9, default: 1 }).authoring).toEqual({ type: 'integer', minimum: 0, maximum: 9, default: 1 })
    expect(single({ type: 'number', minimum: 0.5 }).authoring).toEqual({ type: 'number', minimum: 0.5 })
    expect(single({ type: 'boolean', default: false }).authoring).toEqual({ type: 'boolean', default: false })
    expect(single({ type: 'enum', values: ['Visible', 'Hidden'], default: 'Visible' }).authoring).toEqual({ enum: ['Visible', 'Hidden'], default: 'Visible' })
    expect(single({ type: 'union', options: [{ type: 'integer' }, { type: 'string', pattern: '^-?[0-9]+$' }] }).authoring).toEqual({
      anyOf: [{ type: 'integer' }, { type: 'string', pattern: '^-?[0-9]+$' }],
    })
  })

  it('compiles objects (closed), maps (open with named fields), arrays, refs and raw fragments', () => {
    expect(single({ type: 'object', fields: [{ key: 'a', required: false, node: { type: 'boolean' } }] }).authoring).toEqual({
      type: 'object', additionalProperties: false, properties: { a: { type: 'boolean' } },
    })
    expect(single({ type: 'map', values: { type: 'string' }, fields: [{ key: 'k', required: true, node: { type: 'string' } }] }).authoring).toEqual({
      type: 'object', required: ['k'], properties: { k: { type: 'string' } }, additionalProperties: { type: 'string' },
    })
    expect(single({ type: 'map', values: { type: 'string' } }).authoring).toEqual({ type: 'object', additionalProperties: { type: 'string' } })
    expect(single({ type: 'array', minItems: 1, items: { type: 'string' } }).authoring).toEqual({ type: 'array', minItems: 1, items: { type: 'string' } })
    expect(single({ type: 'ref', definition: 'audioUrl', title: 'Prompt recording', pickFrom: ['audio'] }).authoring).toEqual({
      title: 'Prompt recording', $ref: '#/$defs/audioUrl', 'x-cms-source': 'audio',
    })
    expect(single({ type: 'raw', schema: { type: 'string', format: 'email' } }).public).toEqual({ type: 'string', format: 'email' })
  })

  it('compiles a reference to { type, id } in the authoring schema, kinds in canonical order', () => {
    expect(single({ type: 'reference', title: 'Stone text', to: ['sound', 'grapheme'] }).authoring).toEqual({
      title: 'Stone text',
      type: 'object',
      'x-cms-ref': ['grapheme', 'sound'],
      required: ['type', 'id'],
      additionalProperties: false,
      properties: { type: { enum: ['grapheme', 'sound'] }, id: { type: 'string', pattern: UUID_PATTERN } },
    })
  })

  it('compiles a reference to the public objects, adding only the cms-* definitions it uses', () => {
    const one = single({ type: 'reference', to: ['sound'] })
    expect(one.public).toEqual({ $ref: '#/$defs/cms-sound' })
    expect(Object.keys(Reflect.get(one.publicSchema, '$defs') ?? {})).toEqual(['cms-sound'])
    const two = single({ type: 'reference', title: 'P', to: ['word', 'grapheme'] })
    expect(two.public).toEqual({ title: 'P', anyOf: [{ $ref: '#/$defs/cms-grapheme' }, { $ref: '#/$defs/cms-word' }] })
    expect(Object.keys(Reflect.get(two.publicSchema, '$defs') ?? {})).toEqual(['cms-grapheme', 'cms-word', 'cms-grapheme-sound'])
    expect(JSON.stringify(two.publicSchema)).not.toMatch(/x-cms-/)
  })

  it('produces schemas the server’s validators compile, which accept { type, id } and the public objects', () => {
    const definition = withRoot([
      { key: 'stone', required: true, node: { type: 'reference', to: ['grapheme'] } },
      { key: 'audio', required: false, node: { type: 'ref', definition: 'audioUrl', pickFrom: ['audio'] } },
    ], { audioUrl: { type: 'string', pattern: '^https?://' } })
    const { compiled, publicSchema } = compileDefinition(definition)
    const authoring = authoringAjv().compile(compiled)
    expect(authoring({ stone: { type: 'grapheme', id: ID } })).toBe(true)
    expect(authoring({ stone: 'c' })).toBe(false)
    expect(authoring({ stone: { type: 'word', id: ID } })).toBe(false)
    expect(authoring({ stone: { type: 'grapheme', id: 'gr-en-c' } })).toBe(false)
    expect(authoring({ stone: { type: 'grapheme', id: ID, text: 'c' } })).toBe(false)
    const resolved = publicAjv().compile(publicSchema)
    const grapheme = { type: 'grapheme', id: ID, text: 'c', imageUrl: null, sounds: [{ id: ID, phoneme: { label: '/k/', ipa: 'k' }, audioUrl: null }], extra: 1 }
    expect(resolved({ stone: grapheme })).toBe(true)
    expect(resolved({ stone: { type: 'grapheme', id: ID } })).toBe(false)
  })

  it('emits the reserved cms-* definitions exactly as contract §5.3, after the app’s own, in the fixed order', () => {
    const contract = readFileSync(join(process.cwd(), 'specs/013-schema-builder/contracts/schema-builder-contract.md'), 'utf8')
    const section = contract.slice(contract.indexOf('### 5.3 The reserved public definitions'))
    const start = section.indexOf('```json\n') + '```json\n'.length
    const expected = section.slice(start, section.indexOf('```', start))
    const { publicSchema } = compileDefinition(
      withRoot([{ key: 'x', required: false, node: { type: 'reference', to: ['sound', 'word', 'grapheme'] } }], { mine: { type: 'string' } }),
    )
    const defs = Reflect.get(publicSchema, '$defs') as Record<string, unknown> // built by compileDefinition as an object
    expect(Object.keys(defs)).toEqual(['mine', 'cms-grapheme', 'cms-word', 'cms-sound', 'cms-grapheme-sound'])
    const { mine: _mine, ...reserved } = defs
    expect(JSON.stringify(reserved, null, 2) + '\n').toBe(expected)
    const soundOnly = compileDefinition(withRoot([{ key: 'x', required: false, node: { type: 'reference', to: ['sound'] } }])).publicSchema
    expect(Object.keys(Reflect.get(soundOnly, '$defs') ?? {})).toEqual(['cms-sound'])
  })

  it('emits cms-syllable and cms-sentence exactly as the API, after cms-grapheme-sound (Git Issue 114)', () => {
    const contract = readFileSync(join(process.cwd(), 'specs/114-reference-kinds/contracts/reference-kinds.md'), 'utf8')
    const section = contract.slice(contract.indexOf('## 4. Reserved public definitions'))
    const start = section.indexOf('```json\n') + '```json\n'.length
    const expected = section.slice(start, section.indexOf('```', start))
    const both = compileDefinition(withRoot([{ key: 'x', required: false, node: { type: 'reference', to: ['sentence', 'syllable'] } }]))
    const defs = Reflect.get(both.publicSchema, '$defs') as Record<string, unknown> // built by compileDefinition as an object
    expect(JSON.stringify(defs, null, 2) + '\n').toBe(expected)
    expect(Reflect.get(Reflect.get(both.publicSchema, 'properties') as object, 'x')).toEqual({ anyOf: [{ $ref: '#/$defs/cms-syllable' }, { $ref: '#/$defs/cms-sentence' }] })
    expect(Reflect.get(Reflect.get(both.compiled, 'properties') as object, 'x')).toMatchObject({ 'x-cms-ref': ['syllable', 'sentence'], properties: { type: { enum: ['syllable', 'sentence'] } } })
    const all = compileDefinition(withRoot([{ key: 'x', required: false, node: { type: 'reference', to: ['sentence', 'sound', 'syllable', 'word', 'grapheme'] } }]))
    expect(Object.keys(Reflect.get(all.publicSchema, '$defs') ?? {})).toEqual(['cms-grapheme', 'cms-word', 'cms-sound', 'cms-grapheme-sound', 'cms-syllable', 'cms-sentence'])
    const resolved = publicAjv().compile(both.publicSchema)
    expect(resolved({ x: { type: 'sentence', id: ID, text: 'The cat sat.', audioUrl: null } })).toBe(true)
    expect(resolved({ x: { type: 'sentence', id: ID } })).toBe(false)
  })

  it('writes every schema in the contract’s key order (§5.1), so compiled schemas compare byte for byte', () => {
    const { compiled } = compileDefinition(
      withRoot(
        [
          { key: 's', required: true, node: { type: 'string', pickFrom: ['grapheme'], default: 'a', pattern: '^a', maxLength: 3, minLength: 1, description: 'D', title: 'T' } },
          { key: 'r', required: false, node: { type: 'reference', to: ['word'], description: 'D', title: 'T' } },
          { key: 'f', required: false, node: { type: 'ref', definition: 'a', pickFrom: ['audio'], title: 'T' } },
          { key: 'm', required: false, node: { type: 'map', values: { type: 'boolean' }, fields: [{ key: 'k', required: true, node: { type: 'integer', default: 1, maximum: 2, minimum: 0 } }] } },
          { key: 'l', required: false, node: { type: 'array', items: { type: 'number' }, maxItems: 2, minItems: 1 } },
          { key: 'u', required: false, node: { type: 'union', default: 1, options: [{ type: 'string', pattern: 'x', maxLength: 2, minLength: 1 }, { type: 'number' }] } },
        ],
        { a: { type: 'string' } },
      ),
    )
    const keys = (value: unknown): string[] => (typeof value === 'object' && value !== null ? Object.keys(value) : [])
    const props = Reflect.get(compiled, 'properties') as Record<string, unknown> // an object literal from compile.ts
    expect(keys(compiled)).toEqual(['$schema', 'title', 'description', 'x-schema-version', 'type', 'required', 'additionalProperties', 'properties', '$defs'])
    expect(keys(props['s'])).toEqual(['title', 'description', 'type', 'minLength', 'maxLength', 'pattern', 'default', 'x-cms-source'])
    expect(keys(props['r'])).toEqual(['title', 'description', 'type', 'x-cms-ref', 'required', 'additionalProperties', 'properties'])
    expect(JSON.stringify(Reflect.get(props['r'] as object, 'properties'))).toBe(`{"type":{"enum":["word"]},"id":{"type":"string","pattern":"${UUID_PATTERN.replaceAll('\\', '\\\\')}"}}`)
    expect(keys(props['f'])).toEqual(['title', '$ref', 'x-cms-source'])
    expect(keys(props['m'])).toEqual(['type', 'required', 'properties', 'additionalProperties'])
    expect(keys(Reflect.get(Reflect.get(props['m'] as object, 'properties') as object, 'k'))).toEqual(['type', 'minimum', 'maximum', 'default'])
    expect(keys(props['l'])).toEqual(['type', 'minItems', 'maxItems', 'items'])
    expect(keys(props['u'])).toEqual(['anyOf', 'default'])
    expect(keys((Reflect.get(props['u'] as object, 'anyOf') as unknown[])[0])).toEqual(['type', 'minLength', 'maxLength', 'pattern'])
  })

  it('is deterministic', () => {
    const definition = withRoot([{ key: 'a', required: true, node: { type: 'reference', to: ['word'] } }])
    expect(JSON.stringify(compileDefinition(definition))).toBe(JSON.stringify(compileDefinition(structuredClone(definition))))
  })
})

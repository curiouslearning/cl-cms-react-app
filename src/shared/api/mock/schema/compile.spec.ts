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

  it('is deterministic', () => {
    const definition = withRoot([{ key: 'a', required: true, node: { type: 'reference', to: ['word'] } }])
    expect(JSON.stringify(compileDefinition(definition))).toBe(JSON.stringify(compileDefinition(structuredClone(definition))))
  })
})

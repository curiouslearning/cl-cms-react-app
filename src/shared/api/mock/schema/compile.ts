import type { Definition, DefinitionNode, Field, JsonObject, PickFrom, ReferenceKind, UnionOption } from '../../types'

/**
 * Compiles a definition to its two JSON Schema 2020-12 documents (contract §5): the **authoring** schema (the content
 * form and its validation; references as `{ type, id }` marked `x-cms-ref`, picker hints as `x-cms-source`) and the
 * **public** schema (the resolved documents the app receives; references as the `cms-*` public objects). Deterministic
 * for a definition.
 */

export const SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema'
export const UUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
/** Canonical order of reference kinds (contract §5.1). */
export const KIND_ORDER: readonly ReferenceKind[] = ['grapheme', 'word', 'sound']

type Mode = 'authoring' | 'public'

export interface CompiledSchemas {
  readonly compiled: JsonObject
  readonly publicSchema: JsonObject
}

interface Context {
  readonly mode: Mode
  /** Public mode: the `cms-*` definitions the references use. */
  readonly kinds: Set<ReferenceKind>
}

type Schema = Record<string, unknown>

const notes = (node: { readonly title?: string; readonly description?: string }): Schema => ({
  ...(node.title === undefined ? {} : { title: node.title }),
  ...(node.description === undefined ? {} : { description: node.description }),
})

const opt = (key: string, value: unknown): Schema => (value === undefined ? {} : { [key]: value })

/** `x-cms-source`: a string with one value, else an array (contract §5.1, as v3). */
function source(pickFrom: readonly PickFrom[] | undefined, ctx: Context): Schema {
  if (ctx.mode === 'public' || pickFrom === undefined || pickFrom.length === 0) return {}
  return { 'x-cms-source': pickFrom.length === 1 ? pickFrom[0] : [...pickFrom] }
}

export const orderedKinds = (to: readonly ReferenceKind[]): ReferenceKind[] => KIND_ORDER.filter((k) => to.includes(k))

function option(o: UnionOption): Schema {
  switch (o.type) {
    case 'string':
      return { type: 'string', ...opt('minLength', o.minLength), ...opt('maxLength', o.maxLength), ...opt('pattern', o.pattern) }
    case 'integer':
    case 'number':
      return { type: o.type, ...opt('minimum', o.minimum), ...opt('maximum', o.maximum) }
    case 'boolean':
      return { type: 'boolean' }
    default: {
      const unknown: never = o
      return unknown
    }
  }
}

function properties(fields: readonly Field[], ctx: Context): { required: string[]; properties: Schema } {
  const props: Schema = {}
  for (const field of fields) props[field.key] = node(field.node, ctx)
  return { required: fields.filter((f) => f.required).map((f) => f.key), properties: props }
}

function node(n: DefinitionNode, ctx: Context): Schema {
  switch (n.type) {
    case 'string':
      return {
        ...notes(n),
        type: 'string',
        ...opt('minLength', n.minLength),
        ...opt('maxLength', n.maxLength),
        ...opt('pattern', n.pattern),
        ...opt('default', n.default),
        ...source(n.pickFrom, ctx),
      }
    case 'integer':
    case 'number':
      return { ...notes(n), type: n.type, ...opt('minimum', n.minimum), ...opt('maximum', n.maximum), ...opt('default', n.default) }
    case 'boolean':
      return { ...notes(n), type: 'boolean', ...opt('default', n.default) }
    case 'enum':
      return { ...notes(n), enum: [...n.values], ...opt('default', n.default) }
    case 'object': {
      const { required, properties: props } = properties(n.fields, ctx)
      return { ...notes(n), type: 'object', ...(required.length ? { required } : {}), additionalProperties: false, properties: props }
    }
    case 'map': {
      const { required, properties: props } = properties(n.fields ?? [], ctx)
      return {
        ...notes(n),
        type: 'object',
        ...(required.length ? { required } : {}),
        ...((n.fields ?? []).length ? { properties: props } : {}),
        additionalProperties: node(n.values, ctx),
      }
    }
    case 'array':
      return { ...notes(n), type: 'array', ...opt('minItems', n.minItems), ...opt('maxItems', n.maxItems), items: node(n.items, ctx) }
    case 'union':
      return { ...notes(n), anyOf: n.options.map(option), ...opt('default', n.default) }
    case 'ref':
      return { ...notes(n), $ref: `#/$defs/${n.definition}`, ...source(n.pickFrom, ctx) }
    case 'reference': {
      const kinds = orderedKinds(n.to)
      if (ctx.mode === 'authoring') {
        return {
          ...notes(n),
          type: 'object',
          'x-cms-ref': kinds,
          required: ['type', 'id'],
          additionalProperties: false,
          properties: { type: { enum: kinds }, id: { type: 'string', pattern: UUID_PATTERN } },
        }
      }
      for (const kind of kinds) ctx.kinds.add(kind)
      const [only] = kinds
      return kinds.length === 1 && only !== undefined
        ? { ...notes(n), $ref: `#/$defs/cms-${only}` }
        : { ...notes(n), anyOf: kinds.map((k) => ({ $ref: `#/$defs/cms-${k}` })) }
    }
    case 'raw':
      return structuredClone(n.schema)
    default: {
      const unknown: never = n
      return unknown
    }
  }
}

const nullableString = { type: ['string', 'null'] }
const idText = { type: 'object', required: ['id', 'text'], properties: { id: { type: 'string' }, text: { type: 'string' } } }
const phoneme = { type: 'object', required: ['label', 'ipa'], properties: { label: { type: 'string' }, ipa: nullableString } }

/** The public objects of contract §6 as open schemas (readers ignore unknown keys; the CMS may add some). */
const PUBLIC_DEFS: Readonly<Record<string, Schema>> = {
  'cms-grapheme-sound': {
    title: 'CMS grapheme sound',
    type: 'object',
    required: ['id', 'phoneme', 'audioUrl'],
    properties: { id: { type: 'string' }, phoneme, audioUrl: nullableString },
  },
  'cms-grapheme': {
    title: 'CMS grapheme',
    type: 'object',
    required: ['type', 'id', 'text', 'imageUrl', 'sounds'],
    properties: {
      type: { const: 'grapheme' },
      id: { type: 'string' },
      text: { type: 'string' },
      imageUrl: nullableString,
      sounds: { type: 'array', items: { $ref: '#/$defs/cms-grapheme-sound' } },
    },
  },
  'cms-word': {
    title: 'CMS word',
    type: 'object',
    required: ['type', 'id', 'text', 'audioUrl', 'segments'],
    properties: {
      type: { const: 'word' },
      id: { type: 'string' },
      text: { type: 'string' },
      audioUrl: nullableString,
      segments: {
        type: 'array',
        items: { type: 'object', required: ['grapheme', 'sound'], properties: { grapheme: idText, sound: { $ref: '#/$defs/cms-grapheme-sound' } } },
      },
    },
  },
  'cms-sound': {
    title: 'CMS sound',
    type: 'object',
    required: ['type', 'id', 'phoneme', 'audioUrl', 'grapheme'],
    properties: { type: { const: 'sound' }, id: { type: 'string' }, phoneme, audioUrl: nullableString, grapheme: idText },
  },
}

function document(definition: Definition, mode: Mode): JsonObject {
  const ctx: Context = { mode, kinds: new Set() }
  const { title, description, ...rootKeywords } = node(definition.root, ctx)
  const defs: Schema = {}
  for (const [name, n] of Object.entries(definition.definitions)) defs[name] = node(n, ctx)
  if (mode === 'public') {
    for (const kind of KIND_ORDER) if (ctx.kinds.has(kind)) defs[`cms-${kind}`] = PUBLIC_DEFS[`cms-${kind}`]
    if (ctx.kinds.has('grapheme') || ctx.kinds.has('word')) defs['cms-grapheme-sound'] = PUBLIC_DEFS['cms-grapheme-sound']
  }
  return {
    $schema: SCHEMA_DIALECT,
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    'x-schema-version': definition.schemaVersion,
    ...rootKeywords,
    ...(Object.keys(defs).length ? { $defs: defs } : {}),
  }
}

/** Both compiled schemas of a definition (contract §5). */
export function compileDefinition(definition: Definition): CompiledSchemas {
  return { compiled: document(definition, 'authoring'), publicSchema: document(definition, 'public') }
}

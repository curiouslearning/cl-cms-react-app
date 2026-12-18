import { REFERENCE_KINDS, type Definition, type DefinitionNode, type Field, type JsonObject, type PickFrom, type ReferenceKind, type UnionOption } from '../../types'
import { CMS_DEFS, type CmsDefName } from './cmsDefs'

/**
 * Compiles a definition to its two JSON Schema 2020-12 documents (contract §5): the **authoring** schema (the content
 * form and its validation; references as `{ type, id }` marked `x-cms-ref`, picker hints as `x-cms-source`) and the
 * **public** schema (the resolved documents the app receives; references as the `cms-*` public objects). Deterministic
 * for a definition.
 */

export const SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema'
export const UUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
/** Canonical order of reference kinds (contract §5.1; syllable and sentence appended by Git Issue 114). */
export const KIND_ORDER: readonly ReferenceKind[] = REFERENCE_KINDS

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

const CMS_DEF_ORDER: readonly CmsDefName[] = ['cms-grapheme', 'cms-word', 'cms-sound', 'cms-grapheme-sound', 'cms-syllable', 'cms-sentence']

/** Whether a public schema using `kinds` needs the reserved definition `name`. */
function needs(name: CmsDefName, kinds: ReadonlySet<ReferenceKind>): boolean {
  switch (name) {
    case 'cms-grapheme-sound':
      return kinds.has('grapheme') || kinds.has('word')
    case 'cms-grapheme':
      return kinds.has('grapheme')
    case 'cms-word':
      return kinds.has('word')
    case 'cms-sound':
      return kinds.has('sound')
    case 'cms-syllable':
      return kinds.has('syllable')
    case 'cms-sentence':
      return kinds.has('sentence')
    default: {
      const unknown: never = name
      return unknown
    }
  }
}

function document(definition: Definition, mode: Mode): JsonObject {
  const ctx: Context = { mode, kinds: new Set() }
  const { title, description, ...rootKeywords } = node(definition.root, ctx)
  const defs: Schema = {}
  for (const [name, n] of Object.entries(definition.definitions)) defs[name] = node(n, ctx)
  if (mode === 'public') {
    // Contract §5.2/§5.3: after the app's own definitions, in this order, each only when used; copies, so a caller
    // changing a compiled schema never changes the pinned JSON.
    // `cms-grapheme-sound` comes before the definitions Git Issue 114 appended (the API's spec 114, contract §2).
    for (const name of CMS_DEF_ORDER) if (needs(name, ctx.kinds)) defs[name] = structuredClone(CMS_DEFS[name])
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

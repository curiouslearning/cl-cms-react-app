import { ApiError } from '../../errors'
import {
  PICK_FROM,
  REFERENCE_KINDS,
  type Definition,
  type DefinitionNode,
  type Field,
  type JsonObject,
  type MapNode,
  type ObjectNode,
  type PickFrom,
  type Problem,
  type ReferenceKind,
  type ScalarValue,
  type UnionOption,
} from '../../types'
import { authoringAjv } from './ajv'
import { SCHEMA_DIALECT } from './compile'
import { child } from './pointer'

/**
 * Import: JSON Schema 2020-12 → definition (contract §4). Whatever the definition format models is converted; a
 * subschema using anything else becomes a `raw` node holding it verbatim (warning `IMPORTED_AS_RAW`, naming the
 * keywords); pure annotations the format doesn't model are dropped (warning `IMPORT_DROPPED_ANNOTATION`). Refusals are
 * 422 `IMPORT_FAILED`. Import never saves.
 */

export interface Imported {
  readonly definition: Definition
  readonly warnings: readonly Problem[]
}

type Schema = Record<string, unknown>

const DROPPED = ['examples', '$comment', 'deprecated', 'readOnly', 'writeOnly']
const NOTES = ['title', 'description']

function isRecord(value: unknown): value is Schema {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isScalar = (v: unknown): v is ScalarValue => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0
const isInteger = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function importFailed(reason: string): ApiError {
  return new ApiError(`The schema can't be imported: ${reason}`, 422, { code: 'IMPORT_FAILED' })
}

interface Place {
  /** Instance path template; `null` inside named definitions (not tied to one place). */
  readonly path: string | null
  /** Pointer into the definition being built. */
  readonly at: string
}

class Converter {
  readonly warnings: Problem[] = []

  private warn(code: 'IMPORTED_AS_RAW' | 'IMPORT_DROPPED_ANNOTATION', message: string, place: Place): void {
    this.warnings.push({ code, severity: 'warning', message, ...(place.path === null ? {} : { path: place.path }), at: place.at })
  }

  /** `{ title?, description? }` of a subschema, when they are strings. */
  private notes(s: Schema): { title?: string; description?: string } {
    return {
      ...(typeof s['title'] === 'string' ? { title: s['title'] } : {}),
      ...(typeof s['description'] === 'string' ? { description: s['description'] } : {}),
    }
  }

  /** The keys of `s` that are neither notes, dropped annotations nor in `allowed`. */
  private others(s: Schema, allowed: readonly string[]): string[] {
    return Object.keys(s).filter((k) => !NOTES.includes(k) && !DROPPED.includes(k) && !allowed.includes(k))
  }

  private dropAnnotations(s: Schema, place: Place): void {
    for (const key of DROPPED) if (key in s) this.warn('IMPORT_DROPPED_ANNOTATION', `Dropped "${key}" (an annotation the builder doesn't keep)`, place)
  }

  /** `x-cms-source` as `pickFrom`, dropping unknown values with a warning. */
  private pickFrom(s: Schema, place: Place): { pickFrom?: readonly PickFrom[] } {
    const raw = s['x-cms-source']
    if (raw === undefined) return {}
    const values: unknown[] = Array.isArray(raw) ? raw : [raw]
    const known = PICK_FROM.filter((p) => values.includes(p))
    const unknown = values.filter((v) => !PICK_FROM.some((p) => p === v))
    if (unknown.length) this.warn('IMPORT_DROPPED_ANNOTATION', `Dropped unknown x-cms-source value(s): ${unknown.map((v) => JSON.stringify(v)).join(', ')}`, place)
    return known.length ? { pickFrom: known } : {}
  }

  private raw(s: unknown, place: Place, keywords: readonly string[]): DefinitionNode {
    // A boolean schema as its object form: `true` accepts anything (`{}`), `false` nothing (`{ not: {} }`).
    const schema: JsonObject = isRecord(s) ? structuredClone(s) : s === true ? {} : { not: {} }
    const what = keywords.length ? keywords.join(', ') : 'its form'
    this.warn('IMPORTED_AS_RAW', `Kept as-is (not modelled by the builder): ${what}`, place)
    return { type: 'raw', schema }
  }

  private fields(properties: Schema, required: readonly string[], place: Place, fieldsAt: string): Field[] {
    return Object.entries(properties).map(([key, sub], i) => ({
      key,
      required: required.includes(key),
      node: this.convert(sub, { path: place.path === null ? null : child(place.path, key), at: `${fieldsAt}/fields/${String(i)}/node` }),
    }))
  }

  private unionOption(o: unknown): UnionOption | null {
    if (!isRecord(o)) return null
    const keys = Object.keys(o)
    switch (o['type']) {
      case 'string': {
        if (keys.some((k) => !['type', 'minLength', 'maxLength', 'pattern'].includes(k))) return null
        const { minLength, maxLength, pattern } = o
        if ((minLength !== undefined && !isCount(minLength)) || (maxLength !== undefined && !isCount(maxLength)) || (pattern !== undefined && typeof pattern !== 'string')) return null
        return { type: 'string', ...(minLength === undefined ? {} : { minLength }), ...(maxLength === undefined ? {} : { maxLength }), ...(pattern === undefined ? {} : { pattern }) }
      }
      case 'integer':
      case 'number': {
        if (keys.some((k) => !['type', 'minimum', 'maximum'].includes(k))) return null
        const ok = o['type'] === 'integer' ? isInteger : isNumber
        const { minimum, maximum } = o
        if ((minimum !== undefined && !ok(minimum)) || (maximum !== undefined && !ok(maximum))) return null
        return { type: o['type'], ...(minimum === undefined ? {} : { minimum }), ...(maximum === undefined ? {} : { maximum }) }
      }
      case 'boolean':
        return keys.length === 1 ? { type: 'boolean' } : null
      default:
        return null
    }
  }

  /** One subschema as a node (the mapping table of contract §4). */
  convert(s: unknown, place: Place): DefinitionNode {
    if (!isRecord(s)) return this.raw(s, place, [])
    const notes = this.notes(s)
    if ((s['title'] !== undefined && notes.title === undefined) || (s['description'] !== undefined && notes.description === undefined)) {
      return this.raw(s, place, ['title', 'description'])
    }
    const modelled = this.model(s, notes, place)
    if (modelled === null) return this.raw(s, place, this.others(s, []))
    this.dropAnnotations(s, place)
    return modelled
  }

  private model(s: Schema, notes: { title?: string; description?: string }, place: Place): DefinitionNode | null {
    const type = s['type']
    // A reference exported by the CMS (its authoring schema).
    if ('x-cms-ref' in s) {
      const kinds = s['x-cms-ref']
      if (this.others(s, ['type', 'x-cms-ref', 'required', 'additionalProperties', 'properties']).length || type !== 'object') return null
      if (!Array.isArray(kinds) || !kinds.length || !kinds.every((k) => REFERENCE_KINDS.some((r) => r === k))) return null
      const to = REFERENCE_KINDS.filter((k): k is ReferenceKind => kinds.includes(k))
      return { type: 'reference', ...notes, to }
    }
    if ('$ref' in s) {
      const ref = s['$ref']
      const match = typeof ref === 'string' ? /^#\/\$defs\/([^/]+)$/.exec(ref) : null
      if (!match?.[1] || this.others(s, ['$ref', 'x-cms-source']).length) return null
      const definition = match[1].replaceAll('~1', '/').replaceAll('~0', '~')
      return { type: 'ref', definition, ...notes, ...this.pickFrom(s, place) }
    }
    if ('enum' in s || 'const' in s) {
      const values: unknown = 'enum' in s ? s['enum'] : [s['const']]
      if ('enum' in s && 'const' in s) return null
      if (this.others(s, ['enum', 'const', 'type', 'default']).length || !Array.isArray(values) || !values.every(isScalar)) return null
      if (type !== undefined && !values.every((v) => (type === 'integer' ? isInteger(v) : typeof v === type))) return null
      const fallback = s['default']
      if (fallback !== undefined && !isScalar(fallback)) return null
      return { type: 'enum', ...notes, values, ...(fallback === undefined ? {} : { default: fallback }) }
    }
    if ('anyOf' in s) {
      const options = s['anyOf']
      if (this.others(s, ['anyOf', 'default']).length || !Array.isArray(options) || options.length < 2 || options.length > 4) return null
      const converted = options.map((o: unknown) => this.unionOption(o))
      if (converted.some((o) => o === null)) return null
      const typed = converted.filter((o): o is UnionOption => o !== null)
      if (new Set(typed.map((o) => o.type)).size !== typed.length) return null
      const fallback = s['default']
      if (fallback !== undefined && !isScalar(fallback)) return null
      return { type: 'union', ...notes, options: typed, ...(fallback === undefined ? {} : { default: fallback }) }
    }
    switch (type) {
      case 'string': {
        if (this.others(s, ['type', 'minLength', 'maxLength', 'pattern', 'default', 'x-cms-source']).length) return null
        const { minLength, maxLength, pattern, default: fallback } = s
        if ((minLength !== undefined && !isCount(minLength)) || (maxLength !== undefined && !isCount(maxLength))) return null
        if ((pattern !== undefined && typeof pattern !== 'string') || (fallback !== undefined && typeof fallback !== 'string')) return null
        return {
          type: 'string',
          ...notes,
          ...(minLength === undefined ? {} : { minLength }),
          ...(maxLength === undefined ? {} : { maxLength }),
          ...(pattern === undefined ? {} : { pattern }),
          ...(fallback === undefined ? {} : { default: fallback }),
          ...this.pickFrom(s, place),
        }
      }
      case 'integer':
      case 'number': {
        if (this.others(s, ['type', 'minimum', 'maximum', 'default']).length) return null
        const ok = type === 'integer' ? isInteger : isNumber
        const { minimum, maximum, default: fallback } = s
        if ([minimum, maximum, fallback].some((v) => v !== undefined && !ok(v))) return null
        return {
          type,
          ...notes,
          ...(isNumber(minimum) ? { minimum } : {}),
          ...(isNumber(maximum) ? { maximum } : {}),
          ...(isNumber(fallback) ? { default: fallback } : {}),
        }
      }
      case 'boolean': {
        const fallback = s['default']
        if (this.others(s, ['type', 'default']).length || (fallback !== undefined && typeof fallback !== 'boolean')) return null
        return { type: 'boolean', ...notes, ...(fallback === undefined ? {} : { default: fallback }) }
      }
      case 'object':
        return this.object(s, notes, place)
      case 'array': {
        if (this.others(s, ['type', 'items', 'minItems', 'maxItems']).length || !isRecord(s['items'])) return null
        const { minItems, maxItems } = s
        if ((minItems !== undefined && !isCount(minItems)) || (maxItems !== undefined && !isCount(maxItems))) return null
        const items = this.convert(s['items'], { path: place.path === null ? null : child(place.path, '[]'), at: `${place.at}/items` })
        return { type: 'array', ...notes, ...(minItems === undefined ? {} : { minItems }), ...(maxItems === undefined ? {} : { maxItems }), items }
      }
      default:
        return null
    }
  }

  private object(s: Schema, notes: { title?: string; description?: string }, place: Place): ObjectNode | MapNode | null {
    if (this.others(s, ['type', 'properties', 'required', 'additionalProperties']).length) return null
    const properties = s['properties'] ?? {}
    const required = s['required'] ?? []
    const extra = s['additionalProperties']
    if (!isRecord(properties) || !Array.isArray(required) || !required.every((k): k is string => typeof k === 'string' && k in properties)) return null
    if (extra === false) {
      return { type: 'object', ...notes, fields: this.fields(properties, required, place, place.at) }
    }
    if (!isRecord(extra)) return null // open (absent or true): not modelled
    const fields = this.fields(properties, required, place, place.at)
    const values = this.convert(extra, { path: place.path === null ? null : child(place.path, '{}'), at: `${place.at}/values` })
    return { type: 'map', ...notes, ...(fields.length ? { fields } : {}), values }
  }
}

/** Imports a JSON Schema document (contract §4), or throws 422 `IMPORT_FAILED`. */
export function importJsonSchema(input: unknown): Imported {
  if (!isRecord(input)) throw importFailed('it is not a JSON object')
  const dialect = input['$schema']
  if (dialect !== undefined && dialect !== SCHEMA_DIALECT) throw importFailed(`its $schema is ${JSON.stringify(dialect)}, not ${SCHEMA_DIALECT}`)
  try {
    authoringAjv().compile(input)
  } catch (error) {
    throw importFailed(`it does not compile: ${error instanceof Error ? error.message : String(error)}`)
  }
  const converter = new Converter()
  const { $schema: _dialect, $id: id, 'x-schema-version': version, $defs: defs, ...rootSchema } = input
  if (id !== undefined) converter.warnings.push({ code: 'IMPORT_DROPPED_ANNOTATION', severity: 'warning', message: 'Dropped the top-level "$id"' })
  const root = converter.convert(rootSchema, { path: '', at: '/root' })
  if (root.type !== 'object' && root.type !== 'map') throw importFailed('its root is not an object (closed, or with additionalProperties as a schema)')
  const definitions: Record<string, DefinitionNode> = {}
  if (isRecord(defs)) {
    for (const [name, sub] of Object.entries(defs)) definitions[name] = converter.convert(sub, { path: null, at: `/definitions/${name}` })
  }
  // Raw fallbacks for the root don't keep the conversion's warnings for it: the root is refused above.
  return {
    definition: { format: 'cms-definition/1', schemaVersion: typeof version === 'string' ? version : '', root, definitions },
    warnings: converter.warnings,
  }
}

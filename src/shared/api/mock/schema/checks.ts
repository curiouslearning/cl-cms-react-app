import type { Definition, DefinitionNode, Field, JsonObject, PickFrom, Problem, ScalarValue, UnionOption } from '../../types'
import { authoringAjv, publicAjv } from './ajv'
import { compileDefinition, SCHEMA_DIALECT } from './compile'
import { guardrails, rawRefs } from './guardrails'
import { patternProblem } from './pattern'
import { child } from './pointer'
import { SEMVER } from './semver'

/**
 * The checks of a shape-valid definition (contract §3, §7.1): every error that refuses a save, and the warnings.
 * Structural errors are listed for the root's tree in pre-order (with instance paths), then for each named definition
 * (no path: a definition may be used in several places); then the guardrails' errors (depth, cycles); `COMPILE_FAILED`
 * last, only when nothing else failed. Warnings: the guardrails' (pre-order), then `DEFINITION_UNUSED`.
 */

export interface CheckOutcome {
  readonly errors: readonly Problem[]
  readonly warnings: readonly Problem[]
}

export const MAX_NODES = 5000
export const MAX_DEFINITIONS = 200
export const MAX_ENUM_VALUES = 500
export const KEY_MAX = 200
const NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
// Control characters (U+0000–U+001F, U+007F) are not allowed in keys (contract §2.3).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/

const codePoints = (text: string) => [...text].length

interface Place {
  readonly path: string | null
  readonly at: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether a value satisfies a primitive node or union option (for `DEFAULT_INVALID`). */
function fits(spec: UnionOption | DefinitionNode, value: ScalarValue): boolean {
  switch (spec.type) {
    case 'string': {
      if (typeof value !== 'string') return false
      const n = codePoints(value)
      if (spec.minLength !== undefined && n < spec.minLength) return false
      if (spec.maxLength !== undefined && n > spec.maxLength) return false
      if (spec.pattern !== undefined && patternProblem(spec.pattern) === null && !new RegExp(spec.pattern, 'u').test(value)) return false
      return true
    }
    case 'integer':
    case 'number':
      if (typeof value !== 'number' || (spec.type === 'integer' && !Number.isInteger(value))) return false
      return (spec.minimum === undefined || value >= spec.minimum) && (spec.maximum === undefined || value <= spec.maximum)
    case 'boolean':
      return typeof value === 'boolean'
    case 'enum':
      return spec.values.some((v) => v === value)
    case 'union':
      return spec.options.some((o) => fits(o, value))
    default:
      return false
  }
}

class Checker {
  readonly errors: Problem[] = []
  nodes = 0

  private readonly definition: Definition

  constructor(definition: Definition) {
    this.definition = definition
  }

  error(code: string, message: string, place: Place | null): void {
    const path = place === null ? null : place.path
    this.errors.push({ code, severity: 'error', message, ...(path === null ? {} : { path }), ...(place === null ? {} : { at: place.at }) })
  }

  private range(low: number | undefined, high: number | undefined, what: string, place: Place): void {
    if (low !== undefined && high !== undefined && low > high) this.error('RANGE_INVALID', `The minimum ${what} (${String(low)}) is above the maximum (${String(high)}).`, place)
  }

  private pattern(pattern: string | undefined, place: Place): void {
    if (pattern === undefined) return
    const problem = patternProblem(pattern)
    if (problem) this.error(problem.code, `The pattern ${JSON.stringify(pattern)} ${problem.code === 'PATTERN_UNSAFE' ? 'is unsafe' : 'is invalid'}: ${problem.reason}.`, place)
  }

  private pickFrom(values: readonly PickFrom[] | undefined, place: Place): void {
    if (values === undefined) return
    if (values.length === 0 || new Set(values).size !== values.length) this.error('PICK_FROM_INVALID', 'Picker hints must be a non-empty list without duplicates.', place)
  }

  private defaultOf(node: DefinitionNode, value: ScalarValue | undefined, place: Place): void {
    if (value !== undefined && !fits(node, value)) this.error('DEFAULT_INVALID', `The default ${JSON.stringify(value)} does not satisfy the field's own rules.`, place)
  }

  /** The node a ref chain ends at (null when unknown or cyclic). */
  private target(node: DefinitionNode, seen: readonly string[] = []): DefinitionNode | null {
    if (node.type !== 'ref') return node
    const next = this.definition.definitions[node.definition]
    if (next === undefined || seen.includes(node.definition)) return null
    return this.target(next, [...seen, node.definition])
  }

  fields(fields: readonly Field[], place: Place): void {
    const seen = new Set<string>()
    fields.forEach((field, i) => {
      const fieldPlace = { path: place.path === null ? null : child(place.path, field.key), at: `${place.at}/fields/${String(i)}` }
      if (field.key.length === 0 || codePoints(field.key) > KEY_MAX || CONTROL.test(field.key)) {
        this.error('KEY_INVALID', `The key ${JSON.stringify(field.key)} must be 1–${String(KEY_MAX)} characters without control characters.`, fieldPlace)
      } else if (seen.has(field.key)) {
        this.error('KEY_DUPLICATE', `The key ${JSON.stringify(field.key)} is used twice here.`, fieldPlace)
      }
      seen.add(field.key)
      this.node(field.node, { path: fieldPlace.path, at: `${fieldPlace.at}/node` })
    })
  }

  node(node: DefinitionNode, place: Place): void {
    this.nodes += 1
    switch (node.type) {
      case 'string':
        this.range(node.minLength, node.maxLength, 'length', place)
        this.pattern(node.pattern, place)
        this.pickFrom(node.pickFrom, place)
        this.defaultOf(node, node.default, place)
        return
      case 'integer':
      case 'number':
        this.range(node.minimum, node.maximum, 'value', place)
        this.defaultOf(node, node.default, place)
        return
      case 'boolean':
        return
      case 'enum': {
        const keys = node.values.map((v) => `${typeof v}:${String(v)}`)
        if (node.values.length === 0 || node.values.length > MAX_ENUM_VALUES || new Set(keys).size !== keys.length) {
          this.error('ENUM_INVALID', `A list of choices needs 1–${String(MAX_ENUM_VALUES)} different values.`, place)
        }
        this.defaultOf(node, node.default, place)
        return
      }
      case 'union': {
        if (node.options.length < 2 || node.options.length > 4 || new Set(node.options.map((o) => o.type)).size !== node.options.length) {
          this.error('UNION_INVALID', 'A union needs 2–4 options of different types.', place)
        }
        node.options.forEach((o, i) => {
          const optionPlace = { path: place.path, at: `${place.at}/options/${String(i)}` }
          if (o.type === 'string') {
            this.range(o.minLength, o.maxLength, 'length', optionPlace)
            this.pattern(o.pattern, optionPlace)
          } else if (o.type !== 'boolean') this.range(o.minimum, o.maximum, 'value', optionPlace)
        })
        this.defaultOf(node, node.default, place)
        return
      }
      case 'object':
        this.fields(node.fields, place)
        return
      case 'map':
        this.fields(node.fields ?? [], place)
        this.node(node.values, { path: place.path === null ? null : child(place.path, '{}'), at: `${place.at}/values` })
        return
      case 'array':
        this.range(node.minItems, node.maxItems, 'number of items', place)
        this.node(node.items, { path: place.path === null ? null : child(place.path, '[]'), at: `${place.at}/items` })
        return
      case 'reference': {
        // The API's own messages (its `apps.definition.ts`); an unknown kind can't reach the mock (`ReferenceKind`).
        if (node.to.length === 0) this.error('REFERENCE_TYPES_INVALID', 'A reference must allow at least one kind', place)
        const repeated = node.to.find((kind, i) => node.to.indexOf(kind) !== i)
        if (repeated !== undefined) this.error('REFERENCE_TYPES_INVALID', `The reference kind "${repeated}" is listed more than once`, place)
        return
      }
      case 'ref': {
        if (this.definition.definitions[node.definition] === undefined) {
          this.error('DEFINITION_UNKNOWN', `There is no definition named "${node.definition}".`, place)
          return
        }
        this.pickFrom(node.pickFrom, place)
        if (node.pickFrom !== undefined && this.target(node)?.type !== 'string') {
          this.error('PICK_FROM_INVALID', `Picker hints need "${node.definition}" to be text.`, place)
        }
        return
      }
      case 'raw':
        this.raw(node.schema, place)
        return
      default: {
        const unknown: never = node
        return unknown
      }
    }
  }

  private raw(schema: JsonObject, place: Place): void {
    if (JSON.stringify(schema).includes('"x-cms-ref"')) this.error('RAW_INVALID', 'An as-is fragment cannot contain references (x-cms-ref).', place)
    const unknown = rawRefs(schema).filter((name) => this.definition.definitions[name] === undefined)
    for (const name of new Set(unknown)) this.error('DEFINITION_UNKNOWN', `The as-is fragment refers to "${name}", which is not defined.`, place)
    const patterns: string[] = []
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk)
      else if (isRecord(value)) {
        if (typeof value['pattern'] === 'string') patterns.push(value['pattern'])
        if (isRecord(value['patternProperties'])) patterns.push(...Object.keys(value['patternProperties']))
        Object.values(value).forEach(walk)
      }
    }
    walk(schema)
    for (const pattern of patterns) this.pattern(pattern, place)
    if (unknown.length) return
    try {
      const { compiled } = compileDefinition({ ...this.definition, root: { type: 'object', fields: [] } })
      authoringAjv().compile({ $schema: SCHEMA_DIALECT, ...(isRecord(compiled['$defs']) ? { $defs: compiled['$defs'] } : {}), allOf: [schema] })
    } catch (error) {
      this.error('RAW_INVALID', `The as-is fragment does not compile: ${error instanceof Error ? error.message : String(error)}`, place)
    }
  }
}

/** The errors and warnings of a definition (shape-valid), as check, import and save report them. */
export function checkDefinition(definition: Definition): CheckOutcome {
  const checker = new Checker(definition)
  if (!SEMVER.test(definition.schemaVersion)) {
    checker.error('SCHEMA_VERSION_INVALID', `The schema version ${JSON.stringify(definition.schemaVersion)} is not a semantic version (MAJOR.MINOR.PATCH).`, null)
  }
  checker.node(definition.root, { path: '', at: '/root' })
  const names = Object.keys(definition.definitions)
  for (const name of names) {
    if (!NAME.test(name)) checker.error('DEFINITION_NAME_INVALID', `The definition name "${name}" must start with a letter and use only letters, digits and _ (at most 64).`, { path: null, at: `/definitions/${name}` })
    const node = definition.definitions[name]
    if (node) checker.node(node, { path: null, at: `/definitions/${name}` })
  }
  if (checker.nodes > MAX_NODES || names.length > MAX_DEFINITIONS) {
    checker.error('TOO_LARGE', `A definition has at most ${String(MAX_NODES)} nodes and ${String(MAX_DEFINITIONS)} named definitions (this one: ${String(checker.nodes)} and ${String(names.length)}).`, null)
  }
  const rails = guardrails(definition)
  const errors = [...checker.errors, ...rails.errors]
  if (!errors.length) {
    try {
      const { compiled, publicSchema } = compileDefinition(definition)
      authoringAjv().compile(compiled)
      publicAjv().compile(publicSchema)
    } catch (error) {
      errors.push({ code: 'COMPILE_FAILED', severity: 'error', message: `The compiled schema does not compile: ${error instanceof Error ? error.message : String(error)}` })
    }
  }
  const unused = names
    .filter((name) => !rails.used.has(name))
    .map((name): Problem => ({ code: 'DEFINITION_UNUSED', severity: 'warning', message: `No field uses the definition "${name}".`, at: `/definitions/${name}` }))
  return { errors, warnings: [...rails.warnings, ...unused] }
}

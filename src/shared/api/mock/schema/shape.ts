import { ApiError } from '../../errors'
import { decode } from '../../http/decode'
import { definition as definitionDecoder } from '../../http/schemaDto'
import { PICK_FROM, REFERENCE_KINDS, type Definition } from '../../types'

/**
 * The shape of a definition (contract §7.1, last paragraph): unknown node types, missing keys, wrong value types and
 * unknown keys are a 400 `VALIDATION_ERROR` with Zod-style paths into the request body, before any other check. Limits
 * that the contract gives codes for (key length, enum size, union size, …) are checks, not shape (`checks.ts`).
 */

export type Path = readonly (string | number)[]
export interface ShapeIssue {
  readonly path: Path
  readonly message: string
}

type Issues = ShapeIssue[]

const NODE_KEYS: Readonly<Record<string, readonly string[]>> = {
  string: ['minLength', 'maxLength', 'pattern', 'default', 'pickFrom'],
  integer: ['minimum', 'maximum', 'default'],
  number: ['minimum', 'maximum', 'default'],
  boolean: ['default'],
  enum: ['values', 'default'],
  object: ['fields'],
  map: ['values', 'fields'],
  array: ['items', 'minItems', 'maxItems'],
  reference: ['to'],
  union: ['options', 'default'],
  ref: ['definition', 'pickFrom'],
}
const OPTION_KEYS: Readonly<Record<string, readonly string[]>> = {
  string: ['minLength', 'maxLength', 'pattern'],
  integer: ['minimum', 'maximum'],
  number: ['minimum', 'maximum'],
  boolean: [],
}
const NODE_TYPES = [...Object.keys(NODE_KEYS), 'raw']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function received(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

const expected = (what: string, value: unknown) => (value === undefined ? 'Required' : `Expected ${what}, received ${received(value)}`)

function enumMessage(values: readonly string[], value: unknown): string {
  return value === undefined
    ? 'Required'
    : `Invalid enum value. Expected ${values.map((v) => `'${v}'`).join(' | ')}, received '${String(value)}'`
}

function unknownKeys(record: Record<string, unknown>, allowed: readonly string[], path: Path, issues: Issues): void {
  const extra = Object.keys(record).filter((k) => !allowed.includes(k))
  if (extra.length) issues.push({ path, message: `Unrecognized key(s) in object: ${extra.map((k) => `'${k}'`).join(', ')}` })
}

function text(record: Record<string, unknown>, key: string, path: Path, issues: Issues, limits?: { min: number; max: number }): void {
  const value = record[key]
  if (value === undefined) return
  if (typeof value !== 'string') issues.push({ path: [...path, key], message: expected('string', value) })
  else if (limits && value.length < limits.min) issues.push({ path: [...path, key], message: `String must contain at least ${String(limits.min)} character(s)` })
  else if (limits && value.length > limits.max) issues.push({ path: [...path, key], message: `String must contain at most ${String(limits.max)} character(s)` })
}

function numeric(record: Record<string, unknown>, key: string, path: Path, issues: Issues, kind: 'integer' | 'number' | 'count'): void {
  const value = record[key]
  if (value === undefined) return
  if (typeof value !== 'number' || !Number.isFinite(value)) issues.push({ path: [...path, key], message: expected('number', value) })
  else if (kind !== 'number' && !Number.isInteger(value)) issues.push({ path: [...path, key], message: 'Expected integer, received float' })
  else if (kind === 'count' && value < 0) issues.push({ path: [...path, key], message: 'Number must be greater than or equal to 0' })
}

function scalar(value: unknown, path: Path, issues: Issues): void {
  if (typeof value !== 'string' && typeof value !== 'boolean' && (typeof value !== 'number' || !Number.isFinite(value))) {
    issues.push({ path, message: expected('string | number | boolean', value) })
  }
}

/**
 * A list of names from `allowed`. Unknown names are shape errors here (the typed definition can't hold them); empty
 * lists and duplicates are the checks' `REFERENCE_TYPES_INVALID` / `PICK_FROM_INVALID`.
 */
function names(record: Record<string, unknown>, key: string, allowed: readonly string[], path: Path, issues: Issues, required: boolean): void {
  const value = record[key]
  if (value === undefined && !required) return
  if (!Array.isArray(value)) {
    issues.push({ path: [...path, key], message: expected('array', value) })
    return
  }
  value.forEach((item: unknown, i) => {
    if (typeof item !== 'string' || !allowed.includes(item)) issues.push({ path: [...path, key, i], message: enumMessage(allowed, item) })
  })
}

function defaultOf(record: Record<string, unknown>, type: string, path: Path, issues: Issues): void {
  const value = record['default']
  if (value === undefined) return
  const at = [...path, 'default']
  if (type === 'string' && typeof value !== 'string') issues.push({ path: at, message: expected('string', value) })
  else if (type === 'boolean' && typeof value !== 'boolean') issues.push({ path: at, message: expected('boolean', value) })
  else if (type === 'integer') numeric(record, 'default', path, issues, 'integer')
  else if (type === 'number') numeric(record, 'default', path, issues, 'number')
  else if (type === 'enum' || type === 'union') scalar(value, at, issues)
}

function fieldsOf(record: Record<string, unknown>, path: Path, issues: Issues, required: boolean): void {
  const value = record['fields']
  if (value === undefined && !required) return
  if (!Array.isArray(value)) {
    issues.push({ path: [...path, 'fields'], message: expected('array', value) })
    return
  }
  value.forEach((field: unknown, i) => {
    const at = [...path, 'fields', i]
    if (!isRecord(field)) {
      issues.push({ path: at, message: expected('object', field) })
      return
    }
    unknownKeys(field, ['key', 'required', 'node'], at, issues)
    if (typeof field['key'] !== 'string') issues.push({ path: [...at, 'key'], message: expected('string', field['key']) })
    if (field['required'] !== undefined && typeof field['required'] !== 'boolean') {
      issues.push({ path: [...at, 'required'], message: expected('boolean', field['required']) })
    }
    node(field['node'], [...at, 'node'], issues)
  })
}

function option(value: unknown, path: Path, issues: Issues): void {
  if (!isRecord(value)) {
    issues.push({ path, message: expected('object', value) })
    return
  }
  const type = value['type']
  const keys = typeof type === 'string' ? OPTION_KEYS[type] : undefined
  if (keys === undefined) {
    issues.push({ path: [...path, 'type'], message: enumMessage(Object.keys(OPTION_KEYS), type) })
    return
  }
  unknownKeys(value, ['type', ...keys], path, issues)
  numeric(value, 'minLength', path, issues, 'count')
  numeric(value, 'maxLength', path, issues, 'count')
  text(value, 'pattern', path, issues)
  numeric(value, 'minimum', path, issues, type === 'integer' ? 'integer' : 'number')
  numeric(value, 'maximum', path, issues, type === 'integer' ? 'integer' : 'number')
}

function node(value: unknown, path: Path, issues: Issues): void {
  if (!isRecord(value)) {
    issues.push({ path, message: expected('object', value) })
    return
  }
  const type = value['type']
  if (typeof type !== 'string' || !NODE_TYPES.includes(type)) {
    issues.push({ path: [...path, 'type'], message: enumMessage(NODE_TYPES, type) })
    return
  }
  if (type === 'raw') {
    unknownKeys(value, ['type', 'schema'], path, issues)
    if (!isRecord(value['schema'])) issues.push({ path: [...path, 'schema'], message: expected('object', value['schema']) })
    return
  }
  unknownKeys(value, ['type', 'title', 'description', ...(NODE_KEYS[type] ?? [])], path, issues)
  text(value, 'title', path, issues, { min: 1, max: 200 })
  text(value, 'description', path, issues, { min: 1, max: 2000 })
  switch (type) {
    case 'string':
      numeric(value, 'minLength', path, issues, 'count')
      numeric(value, 'maxLength', path, issues, 'count')
      text(value, 'pattern', path, issues)
      names(value, 'pickFrom', PICK_FROM, path, issues, false)
      break
    case 'integer':
    case 'number':
      numeric(value, 'minimum', path, issues, type)
      numeric(value, 'maximum', path, issues, type)
      break
    case 'enum': {
      const values = value['values']
      if (!Array.isArray(values)) issues.push({ path: [...path, 'values'], message: expected('array', values) })
      else values.forEach((v: unknown, i) => scalar(v, [...path, 'values', i], issues))
      break
    }
    case 'object':
      fieldsOf(value, path, issues, true)
      break
    case 'map':
      node(value['values'], [...path, 'values'], issues)
      fieldsOf(value, path, issues, false)
      break
    case 'array':
      node(value['items'], [...path, 'items'], issues)
      numeric(value, 'minItems', path, issues, 'count')
      numeric(value, 'maxItems', path, issues, 'count')
      break
    case 'reference':
      names(value, 'to', REFERENCE_KINDS, path, issues, true)
      break
    case 'union': {
      const options = value['options']
      if (!Array.isArray(options)) issues.push({ path: [...path, 'options'], message: expected('array', options) })
      else options.forEach((o: unknown, i) => option(o, [...path, 'options', i], issues))
      break
    }
    case 'ref':
      if (typeof value['definition'] !== 'string') issues.push({ path: [...path, 'definition'], message: expected('string', value['definition']) })
      names(value, 'pickFrom', PICK_FROM, path, issues, false)
      break
    default:
      break
  }
  defaultOf(value, type, path, issues)
}

/** The shape problems of a definition, with paths relative to it. */
export function shapeIssues(value: unknown): ShapeIssue[] {
  const issues: Issues = []
  if (!isRecord(value)) return [{ path: [], message: expected('object', value) }]
  unknownKeys(value, ['format', 'schemaVersion', 'root', 'definitions'], [], issues)
  if (value['format'] !== 'cms-definition/1') issues.push({ path: ['format'], message: `Invalid literal value, expected "cms-definition/1"` })
  if (typeof value['schemaVersion'] !== 'string') issues.push({ path: ['schemaVersion'], message: expected('string', value['schemaVersion']) })
  const root = value['root']
  if (isRecord(root) && root['type'] !== 'object' && root['type'] !== 'map') {
    issues.push({ path: ['root', 'type'], message: enumMessage(['object', 'map'], root['type']) })
  } else node(root, ['root'], issues)
  const named = value['definitions']
  if (named !== undefined) {
    if (!isRecord(named)) issues.push({ path: ['definitions'], message: expected('object', named) })
    else for (const [name, n] of Object.entries(named)) node(n, ['definitions', name], issues)
  }
  return issues
}

/**
 * The definition in a request body, or a 400 `VALIDATION_ERROR` naming each problem with its path from the body
 * (`["definition","root","fields",3,"node","type"]`).
 */
export function requireDefinition(value: unknown, prefix: Path = ['definition']): Definition {
  const issues = shapeIssues(value)
  if (issues.length) {
    throw new ApiError('Request validation failed', 400, {
      code: 'VALIDATION_ERROR',
      details: issues.map((issue) => ({ path: [...prefix, ...issue.path], message: issue.message })),
    })
  }
  return decode(definitionDecoder, value)
}

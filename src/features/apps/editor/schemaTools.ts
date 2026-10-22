import { getDefaultFormState, type ErrorSchema, type RJSFSchema, type ValidatorType } from '@rjsf/utils'
import { customizeValidator } from '@rjsf/validator-ajv8'
import Ajv2020, { type ErrorObject } from 'ajv/dist/2020'

import type { JsonObject, ValidationIssue } from '@/shared/api'

import type { ErrorTree } from '../model/documentIssues'

/**
 * The document editor's schema tools (spec 008, research R14, R15, R19, R20): the rjsf validator, the browser check
 * before sending, local `$ref` resolution, the split of a document into a root form and collections, and defaults.
 */

/** The contract's custom keyword: without it, a strict Ajv refuses the app schemas (contract §2). */
const X_SCHEMA_VERSION = { keyword: 'x-schema-version', schemaType: 'string' } as const
/**
 * Where a string's value can be picked from in the CMS (contract §5, spec 009 research R6): an annotation only, with no
 * validate function, so it never affects validation; without it a strict Ajv refuses annotated schemas.
 */
const X_CMS_SOURCE = { keyword: 'x-cms-source' } as const
/** A strict reference field's kinds (spec 013, contract §5.1): an annotation only, like `x-cms-source`. */
const X_CMS_REF = { keyword: 'x-cms-ref' } as const
/** The app schemas' custom keywords, known to every validator here. */
const KEYWORDS = [X_SCHEMA_VERSION, X_CMS_SOURCE, X_CMS_REF]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** JSON Schema objects are rjsf schemas (rjsf types them as draft-07 objects with optional keywords). */
function isSchema(value: unknown): value is RJSFSchema {
  return isRecord(value)
}

/**
 * The schema as rjsf gets it: without `$id`. rjsf's validator caches compiled schemas by `$id`, so a reloaded schema
 * (or another app's) with the same `$id` would be validated against the stale one (research R14).
 */
export function formSchema(schema: JsonObject): RJSFSchema {
  const { $id: _id, ...rest } = schema
  return isSchema(rest) ? rest : {}
}

/** The validator rjsf renders with: Ajv draft 2020-12 with the custom keywords. Create one per app schema. */
export function createFormValidator(): ValidatorType {
  return customizeValidator({ AjvClass: Ajv2020, ajvOptionsOverrides: { keywords: KEYWORDS } })
}

// ── The check before sending (research R15) ─────────────────────────────────

export type DocumentCheck =
  | { readonly ok: true; readonly issues: readonly ValidationIssue[] }
  /** The schema doesn't compile in the browser: the server decides. */
  | { readonly ok: false; readonly problem: string }

type Check = (document: unknown) => DocumentCheck

const checks = new WeakMap<JsonObject, Check>()

/** Ajv's error in the server's words: an extra property reads `must NOT have additional property "x"` (the API's). */
function issueOf(error: ErrorObject): ValidationIssue {
  const extra = error.keyword === 'additionalProperties' ? error.params['additionalProperty'] : undefined
  if (typeof extra === 'string') return { path: error.instancePath, message: `must NOT have additional property "${extra}"` }
  return { path: error.instancePath, message: error.message ?? `must pass "${error.keyword}"` }
}

function compile(schema: JsonObject): Check {
  // One Ajv instance per schema: the server's settings (strict, all errors), and no clash between `$id`s.
  const ajv = new Ajv2020({ allErrors: true, keywords: KEYWORDS, logger: false })
  try {
    const validate = ajv.compile(schema)
    return (document) => {
      validate(document)
      return { ok: true, issues: (validate.errors ?? []).map(issueOf) }
    }
  } catch (error) {
    const problem = `The app's schema can't be checked in the browser: ${error instanceof Error ? error.message : String(error)}`
    return () => ({ ok: false, problem })
  }
}

/** Checks `document` against the app's schema, compiling the schema once per schema object. */
export function validateDocument(schema: JsonObject, document: unknown): DocumentCheck {
  let check = checks.get(schema)
  if (!check) {
    check = compile(schema)
    checks.set(schema, check)
  }
  return check(document)
}

// ── $ref resolution and the split into a root form and collections (research R19) ─

/** Follows a local `$ref` (`#/…`) of `schema` within `root`, keeping the referring schema's other keywords. */
export function resolveRef(schema: RJSFSchema, root: RJSFSchema, depth = 0): RJSFSchema {
  const ref = schema.$ref
  if (typeof ref !== 'string' || !ref.startsWith('#') || depth > 32) return schema
  let target: unknown = root
  for (const raw of ref.slice(1).split('/').filter(Boolean)) {
    const key = raw.replaceAll('~1', '/').replaceAll('~0', '~')
    target = isRecord(target) ? target[key] : undefined
  }
  if (!isSchema(target)) return schema
  const { $ref: _ref, ...siblings } = schema
  return resolveRef({ ...target, ...siblings }, root, depth + 1)
}

/** A root property edited as a list of separately-formed items (an array of objects, e.g. FTM's `Levels`). */
export interface Collection {
  readonly key: string
  /** The list's label: the property's title, else its name. */
  readonly title: string
  /** One item's label, numbered from 1 in headers: the item schema's title, else the list's title. */
  readonly itemTitle: string
  readonly description: string | null
  /** The item schema, carrying the root's `$defs`/`definitions` so its references resolve on its own. */
  readonly itemSchema: RJSFSchema
}

export interface DocumentLayout {
  /** The root schema without the collections: the root form's schema. */
  readonly rootSchema: RJSFSchema
  readonly collections: readonly Collection[]
}

const isObjectSchema = (schema: RJSFSchema) => schema.type === 'object' || (schema.type === undefined && isRecord(schema.properties))

/** Splits the app's schema so that typing in one item never re-processes the whole document (research R19). */
export function documentLayout(schema: RJSFSchema): DocumentLayout {
  const root = resolveRef(schema, schema)
  if (!isObjectSchema(root) || !isRecord(root.properties)) return { rootSchema: schema, collections: [] }
  const shared = {
    ...(schema.$defs === undefined ? {} : { $defs: schema.$defs }),
    ...(schema.definitions === undefined ? {} : { definitions: schema.definitions }),
  }
  const collections: Collection[] = []
  for (const [key, property] of Object.entries(root.properties)) {
    if (!isSchema(property)) continue
    const list = resolveRef(property, schema)
    if (list.type !== 'array' || !isSchema(list.items)) continue
    const item = resolveRef(list.items, schema)
    if (!isObjectSchema(item)) continue
    const title = typeof list.title === 'string' ? list.title : key
    collections.push({
      key,
      title,
      itemTitle: typeof item.title === 'string' ? item.title : title,
      description: typeof list.description === 'string' ? list.description : null,
      itemSchema: { ...item, ...shared },
    })
  }
  if (!collections.length) return { rootSchema: schema, collections }
  const keys = new Set(collections.map((c) => c.key))
  const properties = Object.fromEntries(Object.entries(root.properties).filter(([key]) => !keys.has(key)))
  const required = Array.isArray(root.required) ? root.required.filter((key) => !keys.has(key)) : undefined
  return { rootSchema: { ...root, properties, ...(required ? { required } : {}), ...shared }, collections }
}

// ── Defaults (research R20) ──────────────────────────────────────────────────

/** What a new document (or a new item of `schema`) starts from: the schema's defaults, as the form derives them. */
export function schemaDefaults(validator: ValidatorType, schema: RJSFSchema): unknown {
  return getDefaultFormState(validator, schema, undefined, schema)
}

/** A routed problem tree as rjsf's `extraErrors` (research R16). */
export function toErrorSchema(tree: ErrorTree): ErrorSchema {
  const out: ErrorSchema = {}
  for (const [key, value] of Object.entries(tree)) {
    if (key === '__errors') {
      if (Array.isArray(value)) out.__errors = value
    } else if (value && !Array.isArray(value)) {
      out[key] = toErrorSchema(value)
    }
  }
  return out
}

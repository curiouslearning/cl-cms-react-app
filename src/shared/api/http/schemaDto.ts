/**
 * Decoders for contract v4's schema DTOs (spec 013, data-model.md): definitions (`cms-definition/1`), problems, version
 * suggestions, versions, check and import results. A definition is decoded strictly (its node types and their keys),
 * because the builder edits it; unknown keys are dropped like everywhere else in the client.
 */
import {
  DRAFT_STATUSES,
  PICK_FROM,
  REFERENCE_KINDS,
  type ActivationReadiness,
  type BlockingContent,
  type CheckResult,
  type ContentVersion,
  type ContentVersionSummary,
  type Definition,
  type DefinitionNode,
  type DraftContentVersion,
  type Field,
  type ImportResult,
  type SchemaProposal,
  type JsonObject,
  type LiveContentVersion,
  type MapNode,
  type ObjectNode,
  type OutdatedReference,
  type PickFrom,
  type PreparedContentVersion,
  type Problem,
  type ReferenceKind,
  type ScalarValue,
  type SchemaActivation,
  type SchemaChange,
  type SchemaVersion,
  type SchemaVersionSummary,
  type UnionOption,
  type Usage,
  type ValidationIssue,
  type VersionSuggestion,
} from '../types'
import { array, boolean, DecodeError, isRecord, knownOr, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'

/** A JSON object kept as it is (a compiled schema, a raw fragment). */
export const jsonObject: Decoder<JsonObject> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a JSON object')
  return value
}

const scalar: Decoder<ScalarValue> = (value, path) => {
  if (typeof value === 'string' || typeof value === 'boolean') return value
  return number(value, path)
}

export const integer: Decoder<number> = (value, path) => {
  const n = number(value, path)
  if (!Number.isInteger(n)) throw new DecodeError(path, 'an integer')
  return n
}

/** `{ [key]: decoded }` when the key is present, `{}` otherwise (exact optional properties). */
function optional<K extends string, T>(record: Record<string, unknown>, key: K, decoder: Decoder<T>, path: string): { [P in K]?: T } {
  const value = record[key]
  if (value === undefined) return {}
  // Justified cast: a one-key object built from `key` and its decoded value is exactly `{ [P in K]?: T }`.
  return { [key]: decoder(value, `${path}.${key}`) } as { [P in K]?: T }
}

const pickFrom: Decoder<readonly PickFrom[]> = array(oneOf(PICK_FROM))
const referenceKinds: Decoder<readonly ReferenceKind[]> = array(oneOf(REFERENCE_KINDS))

function annotations(record: Record<string, unknown>, path: string) {
  return { ...optional(record, 'title', string, path), ...optional(record, 'description', string, path) }
}

function bounds<L extends string, H extends string>(record: Record<string, unknown>, path: string, low: L, high: H, decoder: Decoder<number>) {
  return { ...optional(record, low, decoder, path), ...optional(record, high, decoder, path) }
}

const unionOption: Decoder<UnionOption> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'an object')
  const type = oneOf(['string', 'integer', 'number', 'boolean'] as const)(value['type'], `${path}.type`)
  switch (type) {
    case 'string':
      return {
        type,
        ...optional(value, 'minLength', integer, path),
        ...optional(value, 'maxLength', integer, path),
        ...optional(value, 'pattern', string, path),
      }
    case 'integer':
      return { type, ...bounds(value, path, 'minimum', 'maximum', integer) }
    case 'number':
      return { type, ...bounds(value, path, 'minimum', 'maximum', number) }
    case 'boolean':
      return { type }
    default: {
      const unknown: never = type
      return unknown
    }
  }
}

const field: Decoder<Field> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'an object')
  return { key: string(value['key'], `${path}.key`), required: boolean(value['required'] ?? false, `${path}.required`), node: definitionNode(value['node'], `${path}.node`) }
}

const fields: Decoder<readonly Field[]> = array(field)

const NODE_TYPES = ['string', 'integer', 'number', 'boolean', 'enum', 'object', 'map', 'array', 'reference', 'union', 'ref', 'raw'] as const

/** One node of a definition (contract §2.4–§2.11), by its `type`. */
export const definitionNode: Decoder<DefinitionNode> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a definition node')
  const type = oneOf(NODE_TYPES)(value['type'], `${path}.type`)
  const notes = annotations(value, path)
  switch (type) {
    case 'string':
      return {
        type,
        ...notes,
        ...optional(value, 'minLength', integer, path),
        ...optional(value, 'maxLength', integer, path),
        ...optional(value, 'pattern', string, path),
        ...optional(value, 'default', string, path),
        ...optional(value, 'pickFrom', pickFrom, path),
      }
    case 'integer':
      return { type, ...notes, ...bounds(value, path, 'minimum', 'maximum', integer), ...optional(value, 'default', integer, path) }
    case 'number':
      return { type, ...notes, ...bounds(value, path, 'minimum', 'maximum', number), ...optional(value, 'default', number, path) }
    case 'boolean':
      return { type, ...notes, ...optional(value, 'default', boolean, path) }
    case 'enum':
      return { type, ...notes, values: array(scalar)(value['values'], `${path}.values`), ...optional(value, 'default', scalar, path) }
    case 'object':
      return { type, ...notes, fields: fields(value['fields'] ?? [], `${path}.fields`) }
    case 'map':
      return { type, ...notes, values: definitionNode(value['values'], `${path}.values`), ...optional(value, 'fields', fields, path) }
    case 'array':
      return { type, ...notes, items: definitionNode(value['items'], `${path}.items`), ...bounds(value, path, 'minItems', 'maxItems', integer) }
    case 'reference':
      return { type, ...notes, to: referenceKinds(value['to'], `${path}.to`) }
    case 'union':
      return { type, ...notes, options: array(unionOption)(value['options'], `${path}.options`), ...optional(value, 'default', scalar, path) }
    case 'ref':
      return { type, ...notes, definition: string(value['definition'], `${path}.definition`), ...optional(value, 'pickFrom', pickFrom, path) }
    case 'raw':
      return { type, schema: jsonObject(value['schema'], `${path}.schema`) }
    default: {
      const unknown: never = type
      return unknown
    }
  }
}

const rootNode: Decoder<ObjectNode | MapNode> = (value, path) => {
  const node = definitionNode(value, path)
  if (node.type !== 'object' && node.type !== 'map') throw new DecodeError(path, 'an object or map node')
  return node
}

/** A whole definition (contract §2.1); `definitions` keeps the server's order. */
export const definition: Decoder<Definition> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a definition')
  oneOf(['cms-definition/1'] as const)(value['format'], `${path}.format`)
  const named = value['definitions'] ?? {}
  if (!isRecord(named)) throw new DecodeError(`${path}.definitions`, 'an object')
  const definitions: Record<string, DefinitionNode> = {}
  for (const [name, node] of Object.entries(named)) definitions[name] = definitionNode(node, `${path}.definitions.${name}`)
  return {
    format: 'cms-definition/1',
    schemaVersion: string(value['schemaVersion'], `${path}.schemaVersion`),
    root: rootNode(value['root'], `${path}.root`),
    definitions,
  }
}

/** A problem (contract §7.1); an unknown severity reads as a plain warning. */
export const problem: Decoder<Problem> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a problem')
  return {
    code: string(value['code'], `${path}.code`),
    severity: knownOr(['error', 'warning', 'strong-warning'], 'warning')(value['severity'], `${path}.severity`),
    message: string(value['message'], `${path}.message`),
    ...optional(value, 'path', string, path),
    ...optional(value, 'at', string, path),
    ...optional(value, 'depth', number, path),
  }
}

const change: Decoder<SchemaChange> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a change')
  return {
    code: string(value['code'], `${path}.code`),
    path: string(value['path'], `${path}.path`),
    ...optional(value, 'at', string, path),
    message: string(value['message'], `${path}.message`),
  }
}

export const versionSuggestion: Decoder<VersionSuggestion> = object({
  latest: nullable(string),
  bump: oneOf(['initial', 'none', 'patch', 'minor', 'major'] as const),
  suggested: string,
  breakingChanges: array(change),
  additiveChanges: array(change),
})

const summaryFields = {
  id: string,
  appId: string,
  revision: integer,
  schemaVersion: string,
  source: knownOr(['builder', 'import-upload', 'import-app-url', 'legacy'], 'builder'),
  sourceUrl: nullable(string),
  createdAt: string,
  createdBy: string,
  contentCount: integer,
  missingContentCount: integer,
  active: boolean,
  latest: boolean,
}

export const schemaVersionSummary: Decoder<SchemaVersionSummary> = object(summaryFields)

export const schemaVersion: Decoder<SchemaVersion> = object({
  ...summaryFields,
  definition,
  compiled: jsonObject,
  publicSchema: jsonObject,
  warnings: array(problem),
  versionSuggestion,
})

const checkFields = {
  ok: boolean,
  errors: array(problem),
  warnings: array(problem),
  compiled: nullable(jsonObject),
  publicSchema: nullable(jsonObject),
  versionSuggestion,
}

export const checkResult: Decoder<CheckResult> = object(checkFields)

export const importResult: Decoder<ImportResult> = object({
  ...checkFields,
  definition,
  source: oneOf(['import-upload', 'import-app-url'] as const),
  sourceUrl: nullable(string),
})

/** Git Issue 119: `SchemaProposal`, an import result with where the upload came from. */
export const schemaProposal: Decoder<SchemaProposal> = object({
  ...checkFields,
  definition,
  source: oneOf(['import-upload', 'import-app-url'] as const),
  sourceUrl: nullable(string),
  appId: string,
  contentItemId: string,
  engineSlug: string,
  uploadedBy: string,
  createdAt: string,
})

// ── Content versions (contract v5 §8.3) ──────────────────────────────────────

export const outdatedReference: Decoder<OutdatedReference> = object({
  path: string,
  type: oneOf(REFERENCE_KINDS),
  id: string,
  reason: knownOr(['changed', 'missing', 'wrong-language', 'snapshot-stale'], 'changed'),
})

/** One problem with a document (`CONTENT_INVALID` details, prepare issues), with its reference code when sent. */
export const validationIssue: Decoder<ValidationIssue> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'an object')
  return {
    path: string(value['path'], `${path}.path`),
    message: string(value['message'], `${path}.message`),
    ...optional(value, 'code', string, path),
  }
}

/** How a content version was made; an unknown source reads as an editor's save. */
export const contentVersionSource = knownOr(['editor', 're-resolve', 'adopted', 'accepted', 'generated'], 'editor')

export const draftContentVersion: Decoder<DraftContentVersion> = object({
  id: string,
  schemaRevision: integer,
  schemaVersion: string,
  createdAt: string,
  createdBy: string,
  source: withDefault(nullable(contentVersionSource), null),
})

export const liveContentVersion: Decoder<LiveContentVersion> = object({
  id: string,
  schemaRevision: integer,
  schemaVersion: string,
  createdAt: string,
  createdBy: string,
  active: boolean,
  schemaOutdated: boolean,
  referencesOutdated: boolean,
})

const versionSummaryFields = {
  id: string,
  contentId: string,
  schemaRevision: integer,
  schemaVersion: string,
  source: contentVersionSource,
  basedOnVersionId: nullable(string),
  createdAt: string,
  createdBy: string,
  live: boolean,
  served: boolean,
  schemaOutdated: boolean,
  hasReferences: boolean,
  resolvedAt: nullable(string),
  // Git Issue 120; an API without drafts leaves them out.
  draftStatus: withDefault(nullable(oneOf(DRAFT_STATUSES)), null),
  reviewedBy: withDefault(nullable(string), null),
  reviewedAt: withDefault(nullable(string), null),
}

export const contentVersionSummary: Decoder<ContentVersionSummary> = object(versionSummaryFields)

export const contentVersion: Decoder<ContentVersion> = object({
  ...versionSummaryFields,
  data: jsonObject,
  referencesOutdated: boolean,
  outdatedReferences: array(outdatedReference),
})

export const preparedContentVersion: Decoder<PreparedContentVersion> = object({
  schemaRevision: integer,
  schemaVersion: string,
  basedOnVersionId: nullable(string),
  data: jsonObject,
  ok: boolean,
  issues: array(validationIssue),
})

// ── Activation (contract v5 §8.1a) ───────────────────────────────────────────

export const blockingContent: Decoder<BlockingContent> = object({
  contentId: string,
  name: string,
  langCode: string,
  reason: knownOr(['missing-version', 'previous-release-edit'], 'missing-version'),
})

export const activationReadiness: Decoder<ActivationReadiness> = object({
  revision: integer,
  active: boolean,
  ready: boolean,
  blocking: array(blockingContent),
})

export const schemaActivation: Decoder<SchemaActivation> = object({
  id: string,
  appId: string,
  revision: integer,
  schemaVersion: string,
  previousRevision: nullable(integer),
  activatedAt: string,
  activatedBy: string,
})

// ── Usages (contract v5 §8.5) ────────────────────────────────────────────────

export const usage: Decoder<Usage> = object({
  appId: string,
  appName: string,
  contentId: string,
  contentName: string,
  langCode: string,
  contentVersionId: string,
  schemaRevision: integer,
  schemaVersion: string,
  active: boolean,
  // The kind is a plain string: the contract leaves the set of kinds open (library usages share this decoder).
  references: array(object({ path: string, type: string, id: string })),
})

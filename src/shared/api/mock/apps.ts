import type { AppContentsApi, AppsApi } from '../CmsApi'
import { ApiError } from '../errors'
import { hasUserinfo, schemaUrlFor } from '../schemaUrl'
import type { App, AppContent, AppSummary, ContentSummary, JsonObject, ValidationIssue } from '../types'
import { findLanguage, newUuid, type AppContentRecord, type AppRecord, type MockDb } from './db'
import ftmContentSchema from './fixtures/ftm-content-schema.json'
import { badRequest, notFound, publicApiUrl, type MockRuntime } from './runtime'
import { latestOf } from './schemas'

/**
 * Apps and their contents in memory, with the cross-project contract's rules (docs/app-management/contract.md, spec
 * 008): 400 for an invalid name, URL, schema, language or a document that isn't a JSON object, 403 by role, 404, 409
 * for duplicates and an app that still has contents, and a realistic 422 (research R8). The mock doesn't run a JSON
 * Schema validator: it checks the schema root's `required`, `additionalProperties: false` and the `type` of each
 * top-level property, and answers with Ajv-style messages, as the server would.
 *
 * Contract v2: an app created without a schema, and "reload schema", load it from the app's `schemaUrl` through the
 * runtime's `fetchSchema` stand-in ({@link mockSchemaFetcher} by default).
 *
 * Spec 013 (contract v5 §8.2): apps report their active and latest schema revisions and whether they need an import.
 * The deprecated schema uses above keep their v2 behaviour here, writing `schema` directly (an app created that way has
 * no version, so it needs an import), until task T028 removes them from the client and the mock.
 */

const NAME_MAX = 100
/** The API lists at most this many problems in a 422. */
const MAX_ISSUES = 50

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireName(value: string, what: string): string {
  const name = value.trim()
  if (!name || name.length > NAME_MAX) throw badRequest(`${what} must be 1–${String(NAME_MAX)} characters`)
  return name
}

function requireUrl(value: string): string {
  if (schemaUrlFor(value) === null) throw badRequest('url must be an absolute http or https URL')
  if (hasUserinfo(value)) throw badRequest('url must not contain a username or password')
  return value
}

/**
 * The mock's stand-in for loading a schema from an app: every app serves the seeded FTM schema, except hosts under
 * `.invalid` (RFC 2606), which can't be reached, so the failure can be tried by hand.
 */
export function mockSchemaFetcher(schemaUrl: string): unknown {
  if (new URL(schemaUrl).hostname.endsWith('.invalid')) throw new Error('the host could not be reached')
  return structuredClone(ftmContentSchema)
}

/** The schema's `x-schema-version`; 400 when the schema isn't an object or has none. */
function schemaVersionOf(schema: unknown): string {
  if (!isRecord(schema)) throw badRequest('schema must be a JSON object')
  const version = schema['x-schema-version']
  if (typeof version !== 'string' || !version) throw badRequest('schema must have a string "x-schema-version"')
  return version
}

/** 422 `SCHEMA_FETCH_FAILED` (contract v2 §4): names the address and the reason. */
function schemaFetchFailed(schemaUrl: string, reason: string): ApiError {
  return new ApiError(`Could not fetch the app schema from ${schemaUrl}: ${reason}`, 422)
}

/** Loads the schema of the app at `appUrl` (already checked) and checks it like an uploaded one. */
function loadSchema(rt: MockRuntime, appUrl: string): { schema: JsonObject; schemaVersion: string } {
  const schemaUrl = schemaUrlFor(appUrl) ?? appUrl
  let body: unknown
  try {
    body = rt.options.fetchSchema(schemaUrl)
  } catch (error) {
    throw schemaFetchFailed(schemaUrl, error instanceof Error ? error.message : String(error))
  }
  if (!isRecord(body)) throw schemaFetchFailed(schemaUrl, 'the answer is not a JSON object')
  return { schema: body, schemaVersion: schemaVersionOf(body) }
}

const JSON_TYPES = ['string', 'boolean', 'array', 'object', 'integer', 'number'] as const
type JsonType = (typeof JSON_TYPES)[number]

function hasType(value: unknown, type: JsonType): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string'
    case 'boolean':
      return typeof value === 'boolean'
    case 'array':
      return Array.isArray(value)
    case 'object':
      return isRecord(value)
    case 'integer':
      return Number.isInteger(value)
    case 'number':
      return typeof value === 'number'
    default: {
      const exhaustive: never = type
      return exhaustive
    }
  }
}

/** The checks the mock can make without a validator, in Ajv's words (research R8). `data` is a JSON object. */
export function mockValidate(schema: JsonObject, data: Readonly<Record<string, unknown>>): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const required = schema['required']
  if (Array.isArray(required)) {
    for (const key of required) {
      if (typeof key === 'string' && !(key in data)) issues.push({ path: '/', message: `must have required property '${key}'` })
    }
  }
  const properties = isRecord(schema['properties']) ? schema['properties'] : {}
  if (schema['additionalProperties'] === false) {
    for (const key of Object.keys(data)) {
      if (!(key in properties)) issues.push({ path: '/', message: `must NOT have additional property "${key}"` })
    }
  }
  for (const [key, value] of Object.entries(data)) {
    const property = properties[key]
    const type = isRecord(property) ? JSON_TYPES.find((t) => t === property['type']) : undefined
    if (type && !hasType(value, type)) issues.push({ path: `/${key}`, message: `must be ${type}` })
  }
  return issues
}

function requireDocument(app: AppRecord, data: unknown): void {
  if (!isRecord(data)) throw badRequest('data must be a JSON object')
  const issues = mockValidate(app.schema, data)
  if (issues.length) {
    const n = issues.length
    // As the API: the total in the message, at most 50 problems listed.
    const message = `Content does not match the app schema ${app.schemaVersion} (${String(n)} problem${n === 1 ? '' : 's'})`
    throw new ApiError(message, 422, { issues: issues.slice(0, MAX_ISSUES) })
  }
}

function findApp(db: MockDb, id: string): AppRecord {
  const app = db.apps.find((a) => a.id === id)
  if (!app) throw notFound('App not found')
  return app
}

function findContent(db: MockDb, appId: string, contentId: string): AppContentRecord {
  findApp(db, appId)
  const content = db.appContents.find((c) => c.id === contentId && c.appId === appId)
  if (!content) throw notFound('Content not found')
  return content
}

function requireUniqueAppName(db: MockDb, name: string, exceptId: string | null): void {
  if (db.apps.some((a) => a.name === name && a.id !== exceptId)) throw new ApiError(`An app named "${name}" already exists`, 409)
}

function requireUniqueContentName(db: MockDb, appId: string, name: string, langCode: string, exceptId: string | null): void {
  if (db.appContents.some((c) => c.appId === appId && c.name === name && c.langCode === langCode && c.id !== exceptId)) {
    throw new ApiError(`A content named "${name}" already exists in "${langCode}"`, 409)
  }
}

function requireLanguage(db: MockDb, code: string): string {
  if (!findLanguage(db, code)) throw badRequest(`Unknown language "${code}"`)
  return code
}

const byName = (a: { name: string; id: string }, b: { name: string; id: string }) =>
  a.name.localeCompare(b.name) || a.id.localeCompare(b.id)

/** The app's schema state (contract v5 §8.2). */
function schemaState(db: MockDb, app: AppRecord): Pick<AppSummary, 'schemaRevision' | 'latestSchemaRevision' | 'schemaStatus'> {
  return {
    schemaRevision: app.activeRevision,
    latestSchemaRevision: latestOf(db, app.id)?.revision ?? null,
    schemaStatus: app.activeRevision === null ? 'needs-import' : 'current',
  }
}

function toApp(db: MockDb, app: AppRecord): App {
  const { id, name, url, schema, schemaVersion, schemaFetchedAt, createdAt, updatedAt } = app
  const state = schemaState(db, app)
  return {
    id,
    name,
    url,
    schema,
    schemaVersion,
    schemaUrl: schemaUrlFor(url) ?? url,
    schemaFetchedAt,
    createdAt,
    updatedAt,
    ...state,
    schemaProblems: state.schemaStatus === 'needs-import' ? structuredClone(app.legacyProblems) : [],
  }
}

function toSummary(db: MockDb, app: AppRecord): AppSummary {
  const { id, name, url, schemaVersion, createdAt, updatedAt } = app
  const contentCount = db.appContents.filter((c) => c.appId === id).length
  return { id, name, url, schemaVersion, contentCount, createdAt, updatedAt, ...schemaState(db, app) }
}

/**
 * A content's public address, as the API builds it (`<public base>/api/public/contents/<id>`): the mock stands in
 * for the server with `VITE_API_BASE_URL`, resolved against the CMS's origin when relative (research R3).
 */
export function publicContentUrl(apiBaseUrl: string, contentId: string, origin: string): string {
  return publicApiUrl(apiBaseUrl, `/api/public/contents/${encodeURIComponent(contentId)}`, origin)
}

function toContentSummary(rt: MockRuntime, content: AppContentRecord): ContentSummary {
  const { id, appId, name, langCode, schemaVersion, createdAt, updatedAt } = content
  const publicUrl = publicContentUrl(rt.options.apiBaseUrl, id, window.location.origin)
  return { id, appId, name, langCode, schemaVersion, publicUrl, createdAt, updatedAt }
}

function toContent(rt: MockRuntime, content: AppContentRecord): AppContent {
  return { ...toContentSummary(rt, content), data: content.data }
}

export function mockApps(rt: MockRuntime): AppsApi {
  return {
    list: () => rt.call('signed-in', () => [...rt.db.apps].sort(byName).map((a) => toSummary(rt.db, a))),
    get: (id) => rt.call('signed-in', () => toApp(rt.db, findApp(rt.db, id))),
    create: (input) =>
      rt.call('admin', () => {
        const name = requireName(input.name, 'name')
        const url = requireUrl(input.url)
        const uploaded =
          input.schema === undefined ? null : { schema: structuredClone(input.schema), schemaVersion: schemaVersionOf(input.schema) }
        requireUniqueAppName(rt.db, name, null)
        // Without an uploaded schema, the API loads it from the app (contract v2).
        const { schema, schemaVersion } = uploaded ?? loadSchema(rt, url)
        const now = rt.nowIso()
        const app: AppRecord = {
          id: newUuid(rt.db),
          name,
          url,
          schema,
          schemaVersion,
          schemaFetchedAt: uploaded ? null : now,
          createdAt: now,
          updatedAt: now,
          createdBy: rt.actor(),
          activeRevision: null,
          legacyProblems: [],
        }
        rt.db.apps.push(app)
        return toApp(rt.db, app)
      }),
    update: (id, patch) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, id)
        const name = patch.name === undefined ? app.name : requireName(patch.name, 'name')
        const url = patch.url === undefined ? app.url : requireUrl(patch.url)
        const schemaVersion = patch.schema === undefined ? app.schemaVersion : schemaVersionOf(patch.schema)
        requireUniqueAppName(rt.db, name, id)
        app.name = name
        app.url = url
        if (patch.schema !== undefined) {
          app.schema = structuredClone(patch.schema)
          app.schemaFetchedAt = null
        }
        app.schemaVersion = schemaVersion
        app.updatedAt = rt.nowIso()
        return toApp(rt.db, app)
      }),
    remove: (id) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, id)
        const count = rt.db.appContents.filter((c) => c.appId === id).length
        if (count) {
          throw new ApiError(`App "${app.name}" has ${String(count)} content${count === 1 ? '' : 's'} and cannot be deleted`, 409)
        }
        rt.db.apps = rt.db.apps.filter((a) => a.id !== id)
        rt.db.schemaVersions = rt.db.schemaVersions.filter((v) => v.appId !== id)
      }),
    reloadSchema: (id) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, id)
        const { schema, schemaVersion } = loadSchema(rt, app.url)
        const now = rt.nowIso()
        app.schema = schema
        app.schemaVersion = schemaVersion
        app.schemaFetchedAt = now
        app.updatedAt = now
        return toApp(rt.db, app)
      }),
  }
}

export function mockAppContents(rt: MockRuntime): AppContentsApi {
  return {
    list: (appId, langCode) =>
      rt.call('signed-in', () => {
        findApp(rt.db, appId)
        // An unknown language just lists nothing, as the real API does.
        return rt.db.appContents
          .filter((c) => c.appId === appId && (langCode === undefined || c.langCode === langCode))
          .sort((a, b) => a.name.localeCompare(b.name) || a.langCode.localeCompare(b.langCode) || a.id.localeCompare(b.id))
          .map((c) => toContentSummary(rt, c))
      }),
    get: (appId, contentId) => rt.call('signed-in', () => toContent(rt, findContent(rt.db, appId, contentId))),
    create: (appId, input) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const name = requireName(input.name, 'name')
        const langCode = requireLanguage(rt.db, input.langCode)
        requireDocument(app, input.data)
        requireUniqueContentName(rt.db, appId, name, langCode, null)
        const now = rt.nowIso()
        const content: AppContentRecord = {
          id: newUuid(rt.db),
          appId,
          name,
          langCode,
          schemaVersion: app.schemaVersion,
          schemaRevision: app.activeRevision,
          data: structuredClone(input.data),
          createdAt: now,
          updatedAt: now,
          createdBy: rt.actor(),
          updatedBy: rt.actor(),
        }
        rt.db.appContents.push(content)
        return toContent(rt, content)
      }),
    update: (appId, contentId, patch) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const content = findContent(rt.db, appId, contentId)
        const name = patch.name === undefined ? content.name : requireName(patch.name, 'name')
        const langCode = patch.langCode === undefined ? content.langCode : requireLanguage(rt.db, patch.langCode)
        const data = patch.data === undefined ? content.data : patch.data
        // Every update re-validates the resulting document and stamps the app's current schema version.
        requireDocument(app, data)
        requireUniqueContentName(rt.db, appId, name, langCode, contentId)
        content.name = name
        content.langCode = langCode
        content.data = structuredClone(data)
        content.schemaVersion = app.schemaVersion
        content.schemaRevision = app.activeRevision
        content.updatedAt = rt.nowIso()
        content.updatedBy = rt.actor()
        return toContent(rt, content)
      }),
    remove: (appId, contentId) =>
      rt.call('editor', () => {
        findContent(rt.db, appId, contentId)
        rt.db.appContents = rt.db.appContents.filter((c) => c.id !== contentId)
      }),
  }
}

/** How many app contents use a language, for the language delete guard. */
export function appContentUsage(db: MockDb, code: string): number {
  return db.appContents.filter((c) => c.langCode === code).length
}

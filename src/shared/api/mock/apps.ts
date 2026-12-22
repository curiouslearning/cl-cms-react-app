import type { AppContentsApi, AppsApi } from '../CmsApi'
import { ApiError } from '../errors'
import { decode } from '../http/decode'
import { app as appDecoder } from '../http/dto'
import { hasUserinfo, schemaUrlFor } from '../schemaUrl'
import { SCHEMA_MISSING, type App, type AppSummary, type JsonObject, type Problem, type ValidationIssue } from '../types'
import {
  contentVersionMissing,
  contentVersionUnknown,
  defaultShown,
  draftsOfContent,
  liveVersions,
  pendingDrafts,
  prepareVersion,
  proposalOf,
  schemaRevisionUnknown,
  schemaVersionOf,
  targetOf,
  toContent,
  toContentSummary,
  toContentVersion,
  toProposal,
  toProposalSummary,
  toVersionSummary,
  versionsOfContent,
  writeVersion,
} from './contentVersions'
import { createLanguageVersion } from './languageVersion'
import { findEngine, findLanguage, newUuid, type AppContentRecord, type AppRecord, type ContentDraftRecord, type ContentVersionRecord, type MockDb } from './db'
import ftmContentSchema from './fixtures/ftm-content-schema.json'
import { badRequest, notFound, publicApiUrl, type MockRuntime } from './runtime'
import { checkAgainstLatest, definitionInvalid, latestOf, saveVersion } from './schemas'
import { requireDefinition } from './schema/shape'

/**
 * Apps and their contents in memory, with the cross-project contract's rules (docs/app-management/contract.md, spec
 * 008): 400 for an invalid name, URL, schema, language or a document that isn't a JSON object, 403 by role, 404, 409
 * for duplicates and an app that still has contents, and a realistic 422 (research R8). The mock doesn't run a JSON
 * Schema validator: it checks the schema root's `required`, `additionalProperties: false` and the `type` of each
 * top-level property, and answers with Ajv-style messages, as the server would.
 *
 * Spec 013 (contract v5 §8.2): an app is created with a definition, saved as its revision 1 (active); edits change
 * its name and URL only; apps report their active and latest schema revisions and whether they need an import. The
 * runtime's `fetchSchema` stand-in ({@link mockSchemaFetcher} by default) serves the one-time import from an app URL.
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

/** The API's longest engine slug in a body (`AppEngineSlug`, API spec 040). */
const ENGINE_SLUG_MAX = 64

/**
 * API spec 040: `null` unlinks; otherwise the trimmed slug of an initialized engine (400 `VALIDATION_ERROR` at
 * `engineSlug`) that no other app holds (409 `ENGINE_ALREADY_LINKED`). The app's own engine is not a conflict.
 */
function requireFreeEngine(db: MockDb, value: string | null, appId: string): string | null {
  if (value === null) return null
  const slug = value.trim()
  if (slug === '') {
    throw new ApiError('Request validation failed', 400, { code: 'VALIDATION_ERROR', details: [{ path: ['engineSlug'], message: 'Engine slug is required' }] })
  }
  if (slug.length > ENGINE_SLUG_MAX) {
    throw new ApiError('Request validation failed', 400, {
      code: 'VALIDATION_ERROR',
      details: [{ path: ['engineSlug'], message: `Engine slug must be at most ${String(ENGINE_SLUG_MAX)} characters` }],
    })
  }
  if (!findEngine(db, slug)) {
    const message = `Unknown engine "${slug}"`
    throw new ApiError(message, 400, { code: 'VALIDATION_ERROR', details: [{ path: ['engineSlug'], message }] })
  }
  const holder = db.apps.find((a) => a.engineSlug === slug && a.id !== appId)
  if (holder) {
    throw new ApiError(`The engine "${slug}" is already linked to the app "${holder.name}"`, 409, {
      code: 'ENGINE_ALREADY_LINKED',
      details: { engineSlug: slug, appId: holder.id, appName: holder.name },
    })
  }
  return slug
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

/**
 * The app as the API sends it (contract v5.1 §8.2: `schemaProblems` only when `needs-import`), read with the HTTP
 * client's own decoder, so the mock can't hide a field the decoder wrongly requires.
 */
function toApp(db: MockDb, app: AppRecord): App {
  const { id, name, url, schema, schemaVersion, createdAt, updatedAt, createdBy } = app
  const state = schemaState(db, app)
  const wire = {
    id,
    name,
    url,
    schema,
    schemaVersion,
    createdAt,
    updatedAt,
    createdBy,
    ...state,
    engineSlug: app.engineSlug ?? null,
    ...(state.schemaStatus === 'needs-import' ? { schemaProblems: structuredClone(app.legacyProblems) } : {}),
  }
  return decode(appDecoder, wire)
}

function toSummary(db: MockDb, app: AppRecord): AppSummary {
  const { id, name, url, schemaVersion, createdAt, updatedAt } = app
  const contentCount = db.appContents.filter((c) => c.appId === id).length
  return { id, name, url, schemaVersion, contentCount, createdAt, updatedAt, ...schemaState(db, app), engineSlug: app.engineSlug ?? null }
}

/**
 * A content's public address, as the API builds it (`<public base>/api/public/contents/<id>`): the mock stands in
 * for the server with `VITE_API_BASE_URL`, resolved against the CMS's origin when relative (research R3).
 */
export function publicContentUrl(apiBaseUrl: string, contentId: string, origin: string): string {
  return publicApiUrl(apiBaseUrl, `/api/public/contents/${encodeURIComponent(contentId)}`, origin)
}

export function mockApps(rt: MockRuntime): AppsApi {
  return {
    list: () => rt.call('signed-in', () => [...rt.db.apps].sort(byName).map((a) => toSummary(rt.db, a))),
    get: (id) => rt.call('signed-in', () => toApp(rt.db, findApp(rt.db, id))),
    create: (input) =>
      rt.call('admin', () => {
        const name = requireName(input.name, 'name')
        const url = requireUrl(input.url)
        const definition = input.definition === undefined ? undefined : requireDefinition(input.definition)
        requireUniqueAppName(rt.db, name, null)
        const id = newUuid(rt.db)
        // Checked before the app exists: a refused definition creates nothing (422 SCHEMA_DEFINITION_INVALID).
        const check = definition === undefined ? undefined : checkAgainstLatest(rt.db, id, definition)
        if (check && !check.ok) throw definitionInvalid(check)
        const now = rt.nowIso()
        const app: AppRecord = {
          id,
          name,
          url,
          schema: check?.compiled ?? {},
          schemaVersion: definition?.schemaVersion ?? '',
          createdAt: now,
          updatedAt: now,
          createdBy: rt.actor(),
          activeRevision: null,
          // v5.1 change 16: without a definition the app has no schema yet, and nothing is fetched.
          legacyProblems: definition === undefined ? [schemaMissingProblem()] : [],
        }
        rt.db.apps.push(app)
        if (definition !== undefined) saveVersion(rt, app, { definition, baseRevision: null, source: 'builder', sourceUrl: null })
        return toApp(rt.db, app)
      }),
    update: (id, patch) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, id)
        const name = patch.name === undefined ? app.name : requireName(patch.name, 'name')
        const url = patch.url === undefined ? app.url : requireUrl(patch.url)
        // As the API: the engine link is checked before the name.
        const engineSlug = patch.engineSlug === undefined ? (app.engineSlug ?? null) : requireFreeEngine(rt.db, patch.engineSlug, id)
        requireUniqueAppName(rt.db, name, id)
        // As the API: a patch that changes nothing (no name, no URL, the same engine) saves nothing.
        if (patch.name === undefined && patch.url === undefined && engineSlug === (app.engineSlug ?? null)) return toApp(rt.db, app)
        app.name = name
        app.url = url
        app.engineSlug = engineSlug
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
        // Git Issue 120: its proposed documents go with it, as on the API (a proposal never blocks a person).
        rt.db.contentDrafts = rt.db.contentDrafts.filter((d) => d.appId !== id)
      }),
  }
}

/** The written or shown version of a content for an app with versions; a legacy app's content has none. */
const versioned = (app: AppRecord) => app.activeRevision !== null
/** An app created without a schema (contract v5.1 §8.2): no version and no stored schema version. */
const schemaless = (app: AppRecord) => app.activeRevision === null && app.schemaVersion === ''

/** The problem of an app created without a schema (contract v5.1 §7.1), in the API's words. */
export function schemaMissingProblem(): Problem {
  return { code: SCHEMA_MISSING, severity: 'error', message: 'The app has no schema yet: save a first version in the builder or import one' }
}

function findVersion(db: MockDb, contentId: string, versionId: string): ContentVersionRecord {
  const version = versionsOfContent(db, contentId).find((v) => v.id === versionId)
  if (!version) throw notFound('Content version not found')
  return version
}

/** 400 like the API's request validation, for a body it refuses as such. */
function validationError(message: string): ApiError {
  return new ApiError('Request validation failed', 400, { code: 'VALIDATION_ERROR', details: [{ path: [], message }] })
}

export function mockAppContents(rt: MockRuntime): AppContentsApi {
  const stamp = (content: AppContentRecord) => {
    content.updatedAt = rt.nowIso()
    content.updatedBy = rt.actor()
  }
  return {
    list: (appId, langCode, options) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        // An unknown language just lists nothing, as the real API does.
        const contents = rt.db.appContents.filter((c) => c.appId === appId && (langCode === undefined || c.langCode === langCode)).map((c) => toContentSummary(rt, app, c))
        // Git Issue 120: the proposed documents only on request.
        const proposals =
          options?.proposed === true
            ? [...new Set(rt.db.contentDrafts.map((d) => d.contentId))]
                .map((id) => proposalOf(rt.db, appId, id))
                .filter((drafts) => drafts.length > 0)
                .map((drafts) => toProposalSummary(rt, app, drafts))
                .filter((p) => langCode === undefined || p.langCode === langCode)
            : []
        return [...contents, ...proposals].sort((a, b) => a.name.localeCompare(b.name) || a.langCode.localeCompare(b.langCode) || a.id.localeCompare(b.id))
      }),
    get: (appId, contentId, options) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        const revision = options?.schemaRevision
        const proposal = proposalOf(rt.db, appId, contentId)
        if (proposal.length > 0) {
          // Git Issue 120: a proposed document is read only as its draft.
          const wanted = revision ?? app.activeRevision
          const draft = options?.draft === true ? proposal.find((d) => d.schemaRevision === wanted) : undefined
          if (!draft) throw notFound('Content not found')
          return toProposal(rt, app, proposal, draft)
        }
        const content = findContent(rt.db, appId, contentId)
        if (options?.draft === true) {
          // Git Issue 120: the pending draft for the revision (default: the active one), as the API.
          const wanted = revision ?? app.activeRevision
          const draft = pendingDrafts(rt.db, contentId).find((v) => v.schemaRevision === wanted)
          if (!draft) throw notFound(`Content ${contentId} has no pending draft for schema revision ${String(wanted ?? 'none')}`)
          return toContent(rt, app, content, draft)
        }
        if (revision === undefined) return toContent(rt, app, content, defaultShown(rt.db, app, contentId))
        const live = liveVersions(rt.db, contentId).get(revision)
        if (!live) throw notFound(`The content has no version for schema revision ${String(revision)}`)
        return toContent(rt, app, content, live)
      }),
    create: (appId, input) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const name = requireName(input.name, 'name')
        const langCode = requireLanguage(rt.db, input.langCode)
        if (schemaless(app)) throw schemaRevisionUnknown(null)
        if (!versioned(app) && input.schemaRevision !== undefined) throw schemaRevisionUnknown(input.schemaRevision)
        const target = versioned(app) ? targetOf(rt.db, app, input.schemaRevision) : null
        if (!target) requireDocument(app, input.data)
        else if (!isRecord(input.data)) throw badRequest('data must be a JSON object')
        requireUniqueContentName(rt.db, appId, name, langCode, null)
        const now = rt.nowIso()
        const content: AppContentRecord = {
          id: newUuid(rt.db),
          appId,
          name,
          langCode,
          schemaVersion: target?.schemaVersion ?? app.schemaVersion,
          data: structuredClone(input.data),
          createdAt: now,
          updatedAt: now,
          createdBy: rt.actor(),
          updatedBy: rt.actor(),
          previousReleaseEdit: false,
        }
        if (!target) {
          rt.db.appContents.push(content)
          return toContent(rt, app, content, undefined)
        }
        // Validated before the content exists: a refused document creates nothing.
        rt.db.appContents.push(content)
        try {
          const version = writeVersion(rt, app, content, { target, data: input.data, langCode, source: 'editor', basedOnVersionId: null })
          return toContent(rt, app, content, version)
        } catch (error) {
          rt.db.appContents = rt.db.appContents.filter((c) => c.id !== content.id)
          throw error
        }
      }),
    update: (appId, contentId, patch) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const content = findContent(rt.db, appId, contentId)
        const name = patch.name === undefined ? content.name : requireName(patch.name, 'name')
        const langCode = patch.langCode === undefined ? content.langCode : requireLanguage(rt.db, patch.langCode)
        requireUniqueContentName(rt.db, appId, name, langCode, contentId)
        if (!versioned(app)) {
          // A legacy app (no schema version): every update re-validates against the stored schema, as before.
          if (patch.schemaRevision !== undefined) throw schemaRevisionUnknown(patch.schemaRevision)
          const data = patch.data === undefined ? content.data : patch.data
          requireDocument(app, data)
          content.name = name
          content.langCode = langCode
          content.data = structuredClone(data)
          content.schemaVersion = app.schemaVersion
          stamp(content)
          return toContent(rt, app, content, undefined)
        }
        const languageChanged = langCode !== content.langCode
        if (patch.data === undefined && !languageChanged) {
          if (patch.schemaRevision !== undefined || patch.basedOnVersionId !== undefined) {
            throw validationError('schemaRevision and basedOnVersionId need data or a language change')
          }
          // A rename creates no version (§8.3).
          content.name = name
          stamp(content)
          return toContent(rt, app, content, defaultShown(rt.db, app, contentId))
        }
        const target = targetOf(rt.db, app, patch.schemaRevision)
        let data = patch.data
        if (patch.basedOnVersionId !== undefined) findVersionOr422(rt.db, contentId, patch.basedOnVersionId)
        if (data === undefined) {
          const live = liveVersions(rt.db, contentId).get(target.revision)
          if (!live) throw contentVersionMissing(target.revision)
          data = live.data
        }
        const version = writeVersion(rt, app, content, {
          target,
          data,
          langCode,
          source: 'editor',
          basedOnVersionId: patch.basedOnVersionId ?? null,
        })
        content.name = name
        content.langCode = langCode
        stamp(content)
        return toContent(rt, app, content, version)
      }),
    remove: (appId, contentId) =>
      rt.call('editor', () => {
        if (proposalOf(rt.db, appId, contentId).length === 0) findContent(rt.db, appId, contentId)
        rt.db.appContents = rt.db.appContents.filter((c) => c.id !== contentId)
        rt.db.contentVersions = rt.db.contentVersions.filter((v) => v.contentId !== contentId)
        rt.db.contentDrafts = rt.db.contentDrafts.filter((d) => d.contentId !== contentId)
      }),
    versions: (appId, contentId) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        if (proposalOf(rt.db, appId, contentId).length === 0) findContent(rt.db, appId, contentId)
        // Newest first, the drafts merged in by time (ties: the draft first), as the API.
        const shown: (ContentVersionRecord | ContentDraftRecord)[] = [...versionsOfContent(rt.db, contentId), ...draftsOfContent(rt.db, contentId)]
        return shown
          .map((v, i) => ({ v, i }))
          .sort((a, b) => b.v.createdAt.localeCompare(a.v.createdAt) || Number('status' in b.v) - Number('status' in a.v) || b.i - a.i)
          .map(({ v }) => toVersionSummary(rt.db, app, v))
      }),
    version: (appId, contentId, versionId) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        const draft = draftsOfContent(rt.db, contentId).find((d) => d.id === versionId)
        if (proposalOf(rt.db, appId, contentId).length > 0 || (draft && !rt.db.appContents.some((c) => c.id === contentId))) {
          if (!draft) throw notFound('Content version not found')
          return { ...toVersionSummary(rt.db, app, draft), data: structuredClone(draft.data), referencesOutdated: false, outdatedReferences: [] }
        }
        const content = findContent(rt.db, appId, contentId)
        if (draft) return toContentVersion(rt.db, app, content, draft)
        return toContentVersion(rt.db, app, content, findVersion(rt.db, contentId, versionId))
      }),
    prepare: (appId, contentId, input) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const content = findContent(rt.db, appId, contentId)
        if (!versioned(app)) throw schemaRevisionUnknown(input.schemaRevision)
        return prepareVersion(rt, app, content, targetOf(rt.db, app, input.schemaRevision), input.fromVersionId)
      }),
    resolve: (appId, contentId, input) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const content = findContent(rt.db, appId, contentId)
        if (!versioned(app)) throw schemaRevisionUnknown(input?.schemaRevision ?? 0)
        const target = targetOf(rt.db, app, input?.schemaRevision)
        const live = liveVersions(rt.db, contentId).get(target.revision)
        // An unversioned content is adopted for the schema version it was stamped with (§8.3.4).
        const adopt = !live && versionsOfContent(rt.db, contentId).length === 0 && content.schemaVersion === target.schemaVersion
        if (!live && !adopt) throw contentVersionMissing(target.revision)
        const version = writeVersion(rt, app, content, {
          target,
          data: live ? live.data : content.data,
          langCode: content.langCode,
          source: live ? 're-resolve' : 'adopted',
          basedOnVersionId: live?.id ?? null,
        })
        stamp(content)
        return toContent(rt, app, content, version)
      }),
    // Git Issue 120: the mock's callers are all signed-in sessions, so the API's bearer refusal has no counterpart here.
    acceptDraft: (appId, contentId, versionId) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        const proposal = proposalOf(rt.db, appId, contentId)
        if (proposal.length > 0) return acceptProposal(rt, app, pendingDraftOf(rt.db, contentId, versionId))
        const content = findContent(rt.db, appId, contentId)
        const draft = pendingDraftOf(rt.db, contentId, versionId)
        const target = schemaVersionOf(rt.db, appId, draft.schemaRevision)
        if (!target) throw schemaRevisionUnknown(draft.schemaRevision)
        // Checked and resolved again (422, nothing changes), then stored as the live version.
        const version = writeVersion(rt, app, content, { target, data: draft.data, langCode: content.langCode, source: 'accepted', basedOnVersionId: draft.id })
        review(rt, draft, 'accepted')
        stamp(content)
        return toContent(rt, app, content, version)
      }),
    discardDraft: (appId, contentId, versionId) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        if (proposalOf(rt.db, appId, contentId).length === 0) findContent(rt.db, appId, contentId)
        const draft = pendingDraftOf(rt.db, contentId, versionId)
        review(rt, draft, 'discarded')
        return toVersionSummary(rt.db, app, draft)
      }),
    createLanguageVersion: (appId, contentId, input) =>
      rt.call('editor', () => {
        const app = findApp(rt.db, appId)
        // A proposed document has no content record: 404, as the API.
        const content = findContent(rt.db, appId, contentId)
        return createLanguageVersion(rt, app, content, requireLanguage(rt.db, input.langCode), input)
      }),
  }
}

/** A pending draft of the content: 404 for an unknown version, 409 `CONFLICT` for a version or a reviewed draft. */
function pendingDraftOf(db: MockDb, contentId: string, versionId: string): ContentDraftRecord {
  const draft = draftsOfContent(db, contentId).find((d) => d.id === versionId)
  if (draft?.status === 'pending') return draft
  if (!draft) findVersion(db, contentId, versionId)
  throw new ApiError(`Content version ${versionId} is not a pending draft: only a pending draft can be accepted or discarded`, 409, { code: 'CONFLICT' })
}

/** Accepts a proposed document's draft (Git Issue 120): its content and first live version, or 422 and nothing changes. */
function acceptProposal(rt: MockRuntime, app: AppRecord, draft: ContentDraftRecord) {
  const target = schemaVersionOf(rt.db, app.id, draft.schemaRevision)
  if (!target) throw schemaRevisionUnknown(draft.schemaRevision)
  const now = rt.nowIso()
  const content: AppContentRecord = {
    id: draft.contentId,
    appId: app.id,
    name: draft.name ?? '',
    langCode: draft.langCode ?? '',
    schemaVersion: target.schemaVersion,
    data: structuredClone(draft.data),
    createdAt: now,
    updatedAt: now,
    createdBy: draft.createdBy,
    updatedBy: rt.actor(),
    previousReleaseEdit: false,
  }
  // A proposal never blocks a person: a document a person created with its name since wins (the API's 409 `CONFLICT`).
  if (rt.db.appContents.some((c) => c.appId === app.id && c.name === content.name && c.langCode === content.langCode)) {
    throw new ApiError(`A content named "${content.name}" already exists for this app in "${content.langCode}"`, 409, { code: 'CONFLICT' })
  }
  // Checked and resolved again first: a refusal stores neither the content nor its version.
  const version = writeVersion(rt, app, content, { target, data: draft.data, langCode: content.langCode, source: 'accepted', basedOnVersionId: draft.id })
  rt.db.appContents.push(content)
  review(rt, draft, 'accepted')
  return toContent(rt, app, content, version)
}

function review(rt: MockRuntime, draft: ContentDraftRecord, status: 'accepted' | 'discarded'): void {
  draft.status = status
  draft.reviewedBy = rt.actor() ?? 'system'
  draft.reviewedAt = rt.nowIso()
}

/** `basedOnVersionId` must be a version of this content (422 `CONTENT_VERSION_UNKNOWN`). */
function findVersionOr422(db: MockDb, contentId: string, versionId: string): void {
  if (!versionsOfContent(db, contentId).some((v) => v.id === versionId)) throw contentVersionUnknown(versionId)
}

/** How many app contents use a language, for the language delete guard. */
export function appContentUsage(db: MockDb, code: string): number {
  return db.appContents.filter((c) => c.langCode === code).length
}

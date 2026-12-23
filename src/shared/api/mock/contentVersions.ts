import type { ErrorObject, ValidateFunction } from 'ajv'

import { ApiError } from '../errors'
import type {
  AppContent,
  ContentSummary,
  ContentVersion,
  ContentVersionSource,
  ContentVersionSummary,
  Definition,
  DraftContentVersion,
  JsonObject,
  LiveContentVersion,
  OutdatedReference,
  PreparedContentVersion,
  PublicStatus,
  ValidationIssue,
} from '../types'
import { newUuid, type AppContentRecord, type AppRecord, type ContentDraftRecord, type ContentVersionRecord, type MockDb, type SchemaVersionRecord } from './db'
import { publicApiUrl, type MockRuntime } from './runtime'
import { authoringAjv } from './schema/ajv'
import { adoptedReferences, collectReferences, outdatedReferences, resolveDocument } from './schema/references'
import { versionsOf } from './schemas'

/**
 * Content versions in memory (spec 013, contract v5 §8.3, §6.5, §6.6, §9): every write of a document stores an
 * immutable version for one schema revision; the newest per revision is **live**, the live one for the app's active
 * revision is **served** (what the public URL answers). Flags are computed on read, per version.
 */

const MAX_ISSUES = 50

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// ── Reading ─────────────────────────────────────────────────────────────────

/** The content's versions, oldest first. */
export function versionsOfContent(db: MockDb, contentId: string): ContentVersionRecord[] {
  return db.contentVersions.filter((v) => v.contentId === contentId)
}

/** The content's drafts of every status, oldest first (Git Issue 120): apart from its versions. */
export function draftsOfContent(db: MockDb, contentId: string): ContentDraftRecord[] {
  return db.contentDrafts.filter((d) => d.contentId === contentId)
}

/** The content's pending drafts, at most one per revision, by revision. */
export function pendingDrafts(db: MockDb, contentId: string): ContentDraftRecord[] {
  return draftsOfContent(db, contentId)
    .filter((d) => d.status === 'pending')
    .sort((a, b) => a.schemaRevision - b.schemaRevision)
}

/** A proposed document's pending drafts (Git Issue 120): no content record, drafts with a name; empty otherwise. */
export function proposalOf(db: MockDb, appId: string, contentId: string): ContentDraftRecord[] {
  if (db.appContents.some((c) => c.id === contentId)) return []
  return pendingDrafts(db, contentId).filter((d) => d.name !== undefined && d.appId === appId)
}

/** The live version per schema revision: the newest. */
export function liveVersions(db: MockDb, contentId: string): Map<number, ContentVersionRecord> {
  const live = new Map<number, ContentVersionRecord>()
  for (const v of versionsOfContent(db, contentId)) live.set(v.schemaRevision, v)
  return live
}

export function schemaVersionOf(db: MockDb, appId: string, revision: number): SchemaVersionRecord | undefined {
  return versionsOf(db, appId).find((v) => v.revision === revision)
}

/** The version the public URL serves: the live one for the active revision. */
export function servedVersion(db: MockDb, app: AppRecord, contentId: string): ContentVersionRecord | undefined {
  return app.activeRevision === null ? undefined : liveVersions(db, contentId).get(app.activeRevision)
}

/** The newest live version of any revision. */
function newestLive(db: MockDb, contentId: string): ContentVersionRecord | undefined {
  return versionsOfContent(db, contentId).at(-1)
}

const definitionOf = (db: MockDb, appId: string, revision: number): Definition | null => schemaVersionOf(db, appId, revision)?.definition ?? null

function hasReferences(db: MockDb, appId: string, version: ContentVersionRecord): boolean {
  const definition = definitionOf(db, appId, version.schemaRevision)
  return version.references.length > 0 || (definition !== null && collectReferences(definition, version.data).length > 0)
}

/** A live version's outdated references (§9): `snapshot-stale` for references without a snapshot. */
function outdatedOf(db: MockDb, appId: string, content: AppContentRecord, version: ContentVersionRecord): OutdatedReference[] {
  return outdatedReferences(db, {
    definition: definitionOf(db, appId, version.schemaRevision),
    data: version.data,
    langCode: content.langCode,
    references: version.references,
    resolvedAt: version.resolvedAt,
    // A version is immutable: its snapshot is current exactly when it has one.
    updatedAt: version.resolvedAt ?? version.createdAt,
  })
}

function publicStatusOf(db: MockDb, app: AppRecord, content: AppContentRecord): PublicStatus {
  const served = servedVersion(db, app, content.id)
  if (served) return served.resolved === null && hasReferences(db, app.id, served) ? 'not-resolved' : 'served'
  if (versionsOfContent(db, content.id).length) return 'missing-version'
  const active = app.activeRevision === null ? null : definitionOf(db, app.id, app.activeRevision)
  return active !== null && collectReferences(active, content.data).length > 0 ? 'not-resolved' : 'legacy'
}

export function toContentSummary(rt: MockRuntime, app: AppRecord, content: AppContentRecord): ContentSummary {
  const { db } = rt
  const { id, appId, name, langCode, createdAt, updatedAt, previousReleaseEdit } = content
  const served = servedVersion(db, app, id)
  const live = [...liveVersions(db, id).values()].sort((a, b) => a.schemaRevision - b.schemaRevision)
  const versions: LiveContentVersion[] = live.map((v) => ({
    id: v.id,
    schemaRevision: v.schemaRevision,
    schemaVersion: schemaVersionOf(db, appId, v.schemaRevision)?.schemaVersion ?? '',
    createdAt: v.createdAt,
    createdBy: v.createdBy,
    active: v.schemaRevision === app.activeRevision,
    schemaOutdated: v.schemaRevision !== app.activeRevision,
    referencesOutdated: outdatedOf(db, appId, content, v).length > 0,
  }))
  const servedOutdated = served ? outdatedOf(db, appId, content, served).length > 0 || (previousReleaseEdit && hasReferences(db, appId, served)) : false
  return {
    id,
    appId,
    name,
    langCode,
    schemaVersion: served ? (schemaVersionOf(db, appId, served.schemaRevision)?.schemaVersion ?? content.schemaVersion) : content.schemaVersion,
    publicUrl: publicApiUrl(rt.options.apiBaseUrl, `/api/public/contents/${encodeURIComponent(id)}`, window.location.origin),
    createdAt,
    updatedAt,
    schemaRevision: served?.schemaRevision ?? null,
    versions,
    schemaOutdated: served === undefined,
    referencesOutdated: servedOutdated,
    previousReleaseEdit,
    publicStatus: publicStatusOf(db, app, content),
    drafts: draftViews(db, appId, pendingDrafts(db, id)),
    proposed: false,
  }
}

function draftViews(db: MockDb, appId: string, drafts: readonly ContentDraftRecord[]): DraftContentVersion[] {
  return drafts.map((v) => ({
    id: v.id,
    schemaRevision: v.schemaRevision,
    schemaVersion: schemaVersionOf(db, appId, v.schemaRevision)?.schemaVersion ?? '',
    createdAt: v.createdAt,
    createdBy: v.createdBy,
    source: v.source,
  }))
}

/** A proposed document as a content (Git Issue 120): never served, no versions, its pending drafts (newest named it). */
export function toProposalSummary(rt: MockRuntime, app: AppRecord, drafts: readonly ContentDraftRecord[]): ContentSummary {
  const byTime = [...drafts].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const oldest = byTime[0]
  const newest = byTime.at(-1)
  if (!oldest || !newest) throw new Error('A proposed document has a pending draft')
  return {
    id: newest.contentId,
    appId: app.id,
    name: newest.name ?? '',
    langCode: newest.langCode ?? '',
    schemaVersion: schemaVersionOf(rt.db, app.id, newest.schemaRevision)?.schemaVersion ?? '',
    publicUrl: publicApiUrl(rt.options.apiBaseUrl, `/api/public/contents/${encodeURIComponent(newest.contentId)}`, window.location.origin),
    createdAt: oldest.createdAt,
    updatedAt: newest.createdAt,
    schemaRevision: null,
    versions: [],
    schemaOutdated: true,
    referencesOutdated: false,
    previousReleaseEdit: false,
    publicStatus: 'missing-version',
    drafts: draftViews(rt.db, app.id, [...drafts].sort((a, b) => a.schemaRevision - b.schemaRevision)),
    proposed: true,
  }
}

/** A proposed document showing one of its drafts (Git Issue 120). */
export function toProposal(rt: MockRuntime, app: AppRecord, drafts: readonly ContentDraftRecord[], draft: ContentDraftRecord): AppContent {
  return {
    ...toProposalSummary(rt, app, drafts),
    data: structuredClone(draft.data),
    version: toVersionSummary(rt.db, app, draft),
    resolvedAt: null,
    outdatedReferences: [],
  }
}

const isDraftRecord = (v: ContentVersionRecord | ContentDraftRecord): v is ContentDraftRecord => 'status' in v

export function toVersionSummary(db: MockDb, app: AppRecord, version: ContentVersionRecord | ContentDraftRecord): ContentVersionSummary {
  const draft = isDraftRecord(version) ? version : undefined
  const live = draft === undefined && liveVersions(db, version.contentId).get(version.schemaRevision) === version
  return {
    id: version.id,
    contentId: version.contentId,
    schemaRevision: version.schemaRevision,
    schemaVersion: schemaVersionOf(db, app.id, version.schemaRevision)?.schemaVersion ?? '',
    source: version.source,
    basedOnVersionId: version.basedOnVersionId,
    createdAt: version.createdAt,
    createdBy: version.createdBy,
    live,
    served: live && version.schemaRevision === app.activeRevision,
    schemaOutdated: version.schemaRevision !== app.activeRevision,
    hasReferences: hasReferences(db, app.id, version),
    resolvedAt: version.resolvedAt,
    draftStatus: draft?.status ?? null,
    reviewedBy: draft?.reviewedBy ?? null,
    reviewedAt: draft?.reviewedAt ?? null,
  }
}

export function toContentVersion(db: MockDb, app: AppRecord, content: AppContentRecord, version: ContentVersionRecord): ContentVersion {
  const summary = toVersionSummary(db, app, version)
  // Flags of superseded versions are not computed (§9).
  const outdated = summary.live ? outdatedOf(db, app.id, content, version) : []
  return { ...summary, data: structuredClone(version.data), referencesOutdated: outdated.length > 0, outdatedReferences: outdated }
}

/** A content showing `version` (or, unversioned, its stored document). */
export function toContent(rt: MockRuntime, app: AppRecord, content: AppContentRecord, version: ContentVersionRecord | undefined): AppContent {
  const summary = toContentSummary(rt, app, content)
  if (!version) return { ...summary, data: content.data, version: null, resolvedAt: null, outdatedReferences: [] }
  return {
    ...summary,
    data: structuredClone(version.data),
    version: toVersionSummary(rt.db, app, version),
    resolvedAt: version.resolvedAt,
    outdatedReferences: outdatedOf(rt.db, app.id, content, version),
  }
}

/** What the content detail shows without a revision: the served version, else the newest live one (§8.3); never a draft. */
export function defaultShown(db: MockDb, app: AppRecord, contentId: string): ContentVersionRecord | undefined {
  return servedVersion(db, app, contentId) ?? newestLive(db, contentId)
}

// ── Writing ─────────────────────────────────────────────────────────────────

/** 422 `SCHEMA_REVISION_UNKNOWN`; `null` = the app has no schema yet (contract v5.1 §8.2, created with `{ name, url }`). */
export function schemaRevisionUnknown(revision: number | null): ApiError {
  const message = revision === null ? 'This app has no schema version yet: an admin must save or import one' : `This app has no schema revision ${String(revision)}`
  return new ApiError(message, 422, { code: 'SCHEMA_REVISION_UNKNOWN', details: { schemaRevision: revision } })
}

export function contentVersionUnknown(versionId: string): ApiError {
  return new ApiError(`Content version ${versionId} is not a version of this content`, 422, { code: 'CONTENT_VERSION_UNKNOWN', details: { contentVersionId: versionId } })
}

export function contentVersionMissing(revision: number): ApiError {
  return new ApiError(`The content has no version for schema revision ${String(revision)}`, 409, { code: 'CONTENT_VERSION_MISSING', details: { schemaRevision: revision } })
}

/** The target schema version (`schemaRevision`, default the active one); 422 `SCHEMA_REVISION_UNKNOWN`. */
export function targetOf(db: MockDb, app: AppRecord, revision: number | undefined): SchemaVersionRecord {
  const wanted = revision ?? app.activeRevision
  const target = wanted === null ? undefined : schemaVersionOf(db, app.id, wanted)
  if (!target) throw schemaRevisionUnknown(wanted ?? 0)
  return target
}

const validators = new WeakMap<JsonObject, ValidateFunction>()

/** Ajv's error in the server's words (the whole document is `/`, an extra property is named). */
function issueOf(error: ErrorObject): ValidationIssue {
  const path = error.instancePath === '' ? '/' : error.instancePath
  const extra = error.keyword === 'additionalProperties' ? error.params['additionalProperty'] : undefined
  if (typeof extra === 'string') return { path, message: `must NOT have additional property "${extra}"` }
  return { path, message: error.message ?? `must pass "${error.keyword}"` }
}

/** `data`'s problems with a schema version's authoring schema (§6.5 step 1). */
export function schemaIssues(target: SchemaVersionRecord, data: unknown): ValidationIssue[] {
  let validate = validators.get(target.compiled)
  if (!validate) {
    validate = authoringAjv().compile(target.compiled)
    validators.set(target.compiled, validate)
  }
  validate(data)
  return (validate.errors ?? []).map(issueOf)
}

export function contentInvalid(issues: readonly ValidationIssue[], schemaVersion: string): ApiError {
  const n = issues.length
  // As the API: the total in the message, at most 50 problems listed.
  return new ApiError(`Content does not match the app schema ${schemaVersion} (${String(n)} problem${n === 1 ? '' : 's'})`, 422, {
    code: 'CONTENT_INVALID',
    issues: issues.slice(0, MAX_ISSUES),
  })
}

/** Validates and resolves `data` for `target` in `langCode` (§6.5 steps 1–2): the issues, or the resolution. */
function check(rt: MockRuntime, target: SchemaVersionRecord, data: unknown, langCode: string) {
  const issues = schemaIssues(target, data)
  if (issues.length) return { ok: false as const, issues }
  const url = (path: string) => publicApiUrl(rt.options.apiBaseUrl, path, window.location.origin)
  const resolution = resolveDocument(rt.db, target.definition, data, langCode, url)
  return resolution.ok ? { ok: true as const, resolution } : { ok: false as const, issues: [...resolution.issues] }
}

export interface WriteRequest {
  readonly target: SchemaVersionRecord
  readonly data: unknown
  readonly langCode: string
  readonly source: ContentVersionSource
  readonly basedOnVersionId: string | null
}

/** Validates and resolves a document to write, or throws 422 `CONTENT_INVALID`. */
export function checkedResolution(rt: MockRuntime, request: WriteRequest) {
  const checked = check(rt, request.target, request.data, request.langCode)
  if (!checked.ok) throw contentInvalid(checked.issues, request.target.schemaVersion)
  return checked.resolution
}

/**
 * Adoption (contract v5.1 §8.3.4): the stored document is not re-validated (the previous release validated it), and its
 * references are recorded even when they can't be resolved (the version is then unresolved, so it shows as outdated).
 */
function adopted(rt: MockRuntime, request: WriteRequest) {
  const url = (path: string) => publicApiUrl(rt.options.apiBaseUrl, path, window.location.origin)
  return adoptedReferences(rt.db, request.target.definition, request.data, request.langCode, url)
}

/** Stores a new version of `content` (§6.5 step 3), or throws 422 `CONTENT_INVALID`; updates the mirror. */
export function writeVersion(rt: MockRuntime, app: AppRecord, content: AppContentRecord, request: WriteRequest): ContentVersionRecord {
  if (!isRecord(request.data)) throw new ApiError('data must be a JSON object', 400)
  const { resolved, references } = request.source === 'adopted' ? adopted(rt, request) : checkedResolution(rt, request)
  const now = rt.nowIso()
  const version: ContentVersionRecord = {
    id: newUuid(rt.db),
    contentId: content.id,
    schemaRevision: request.target.revision,
    source: request.source,
    basedOnVersionId: request.basedOnVersionId,
    createdAt: now,
    createdBy: rt.actor() ?? 'system',
    data: structuredClone(request.data),
    resolved,
    resolvedAt: resolved === null ? null : now,
    references,
  }
  rt.db.contentVersions.push(version)
  content.previousReleaseEdit = false
  syncMirror(rt.db, app, content)
  return version
}

/**
 * Stores a pending draft of `contentId` (Git Issue 55: a language version), checked like a save (422 `CONTENT_INVALID`);
 * it supersedes the content's pending draft for the same revision. `proposal` names a proposed document's app, name
 * and language (no content record).
 */
export function writeDraft(
  rt: MockRuntime,
  contentId: string,
  request: WriteRequest,
  proposal?: { readonly appId: string; readonly name: string; readonly langCode: string },
): ContentDraftRecord {
  if (!isRecord(request.data)) throw new ApiError('data must be a JSON object', 400)
  const { resolved, references } = checkedResolution(rt, request)
  for (const d of rt.db.contentDrafts) {
    if (d.contentId === contentId && d.schemaRevision === request.target.revision && d.status === 'pending') d.status = 'superseded'
  }
  const now = rt.nowIso()
  const draft: ContentDraftRecord = {
    id: newUuid(rt.db),
    contentId,
    schemaRevision: request.target.revision,
    source: request.source,
    basedOnVersionId: request.basedOnVersionId,
    createdAt: now,
    createdBy: rt.actor() ?? 'system',
    data: structuredClone(request.data),
    resolved,
    resolvedAt: resolved === null ? null : now,
    references,
    status: 'pending',
    ...proposal,
  }
  rt.db.contentDrafts.push(draft)
  return draft
}

/** Keeps the stored document equal to the served version, else the newest live one (§8.3.4). */
export function syncMirror(db: MockDb, app: AppRecord, content: AppContentRecord): void {
  const shown = defaultShown(db, app, content.id)
  if (!shown) return
  content.data = structuredClone(shown.data)
  content.schemaVersion = schemaVersionOf(db, app.id, shown.schemaRevision)?.schemaVersion ?? content.schemaVersion
}

/** A version to copy from (§8.3.2): `fromVersionId`, else the served one, else the newest live one. */
export function sourceVersion(db: MockDb, app: AppRecord, content: AppContentRecord, fromVersionId: string | undefined): ContentVersionRecord | undefined {
  if (fromVersionId !== undefined) {
    const from = versionsOfContent(db, content.id).find((v) => v.id === fromVersionId)
    if (!from) throw contentVersionUnknown(fromVersionId)
    return from
  }
  return defaultShown(db, app, content.id)
}

/** Copies a version verbatim and validates the copy against `target`, storing nothing (§8.3.2). */
export function prepareVersion(rt: MockRuntime, app: AppRecord, content: AppContentRecord, target: SchemaVersionRecord, fromVersionId: string | undefined): PreparedContentVersion {
  const from = sourceVersion(rt.db, app, content, fromVersionId)
  const data = structuredClone(from ? from.data : isRecord(content.data) ? content.data : {})
  const checked = check(rt, target, data, content.langCode)
  const issues = checked.ok ? [] : checked.issues.slice(0, MAX_ISSUES)
  return { schemaRevision: target.revision, schemaVersion: target.schemaVersion, basedOnVersionId: from?.id ?? null, data, ok: issues.length === 0, issues }
}

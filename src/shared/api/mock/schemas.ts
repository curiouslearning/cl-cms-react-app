import type { SchemasApi } from '../CmsApi'
import { ApiError } from '../errors'
import { schemaUrlFor } from '../schemaUrl'
import type {
  ActivationReadiness,
  BlockingContent,
  CheckResult,
  Definition,
  ImportResult,
  ImportedFrom,
  JsonObject,
  Problem,
  SchemaProposal,
  SchemaSource,
  SchemaVersion,
  SchemaVersionSummary,
} from '../types'
import { syncMirror } from './contentVersions'
import { newUuid, type AppRecord, type MockDb, type SchemaVersionRecord } from './db'
import { badRequest, notFound, type MockRuntime } from './runtime'
import { canonical } from './schema/canonical'
import { checkDefinition } from './schema/checks'
import { compileDefinition } from './schema/compile'
import { importJsonSchema } from './schema/importer'
import { compareSemver, parseSemver } from './schema/semver'
import { requireDefinition } from './schema/shape'
import { suggestVersion, understatement } from './schema/versioning'

/**
 * Schema versions in memory (contract v5 §8.1, §3.4): immutable numbered versions per app, the check and import
 * endpoints, and the save rules against the app's **latest** version (highest revision). Saving does not activate a
 * version, except an app's first. Activation itself comes with content versions (tasks T020, T021).
 */

function findApp(db: MockDb, id: string): AppRecord {
  const app = db.apps.find((a) => a.id === id)
  if (!app) throw notFound('App not found')
  return app
}

/** The app's versions, by revision ascending. */
export function versionsOf(db: MockDb, appId: string): SchemaVersionRecord[] {
  return db.schemaVersions.filter((v) => v.appId === appId).sort((a, b) => a.revision - b.revision)
}

export function latestOf(db: MockDb, appId: string): SchemaVersionRecord | null {
  return versionsOf(db, appId).at(-1) ?? null
}

/** Contents with a live content version for the revision, and those without (contract v5 §8.1). */
function counts(db: MockDb, record: SchemaVersionRecord): { contentCount: number; missingContentCount: number } {
  const contents = db.appContents.filter((c) => c.appId === record.appId)
  const contentCount = contents.filter((c) => db.contentVersions.some((v) => v.contentId === c.id && v.schemaRevision === record.revision)).length
  return { contentCount, missingContentCount: contents.length - contentCount }
}

export function toVersionSummary(db: MockDb, record: SchemaVersionRecord): SchemaVersionSummary {
  const { id, appId, revision, schemaVersion, source, sourceUrl, createdAt, createdBy } = record
  const app = db.apps.find((a) => a.id === appId)
  return {
    id,
    appId,
    revision,
    schemaVersion,
    source,
    sourceUrl,
    createdAt,
    createdBy,
    ...counts(db, record),
    active: app?.activeRevision === revision,
    latest: latestOf(db, appId)?.revision === revision,
  }
}

function toVersion(db: MockDb, record: SchemaVersionRecord): SchemaVersion {
  return {
    ...toVersionSummary(db, record),
    definition: structuredClone(record.definition),
    compiled: structuredClone(record.compiled),
    publicSchema: structuredClone(record.publicSchema),
    warnings: structuredClone(record.warnings),
    versionSuggestion: structuredClone(record.versionSuggestion),
  }
}

/** The check of contract §8.1 for a shape-valid definition: problems, compiled schemas when ok, the suggestion. */
export function checkAgainstLatest(db: MockDb, appId: string, definition: Definition): CheckResult {
  const { errors, warnings } = checkDefinition(definition)
  const versionSuggestion = suggestVersion(latestOf(db, appId)?.definition ?? null, definition)
  const understated = understatement(versionSuggestion, definition.schemaVersion)
  const ok = errors.length === 0
  const compiled = ok ? compileDefinition(definition) : null
  return {
    ok,
    errors,
    warnings: understated ? [...warnings, understated] : warnings,
    compiled: compiled?.compiled ?? null,
    publicSchema: compiled?.publicSchema ?? null,
    versionSuggestion,
  }
}

const sameDefinition = (a: Definition, b: Definition) => canonical(a) === canonical(b)

export function definitionInvalid(result: CheckResult): ApiError {
  const { errors, warnings, versionSuggestion } = result
  const n = errors.length
  return new ApiError(`The schema definition has ${String(n)} error${n === 1 ? '' : 's'}`, 422, {
    code: 'SCHEMA_DEFINITION_INVALID',
    details: { errors, warnings, versionSuggestion },
  })
}

export interface SaveRequest {
  readonly definition: Definition
  readonly baseRevision: number | null
  readonly source: SchemaSource
  readonly sourceUrl: string | null
}

/**
 * Saves a version under the §3.4 rules, in order: a stale `baseRevision` (409 `SCHEMA_REVISION_CONFLICT`), errors
 * (422), the no-op (the latest version, unchanged), a taken version string (409), one not greater than the latest
 * (409). The understated-bump warning is kept with the version. An app's first version becomes its active one.
 */
export function saveVersion(rt: MockRuntime, app: AppRecord, request: SaveRequest): SchemaVersionRecord {
  const { definition } = request
  const latest = latestOf(rt.db, app.id)
  const latestRevision = latest?.revision ?? null
  if (request.baseRevision !== latestRevision) {
    throw new ApiError(`Another admin saved revision ${String(latestRevision)} of this schema`, 409, {
      code: 'SCHEMA_REVISION_CONFLICT',
      details: { latestRevision },
    })
  }
  const result = checkAgainstLatest(rt.db, app.id, definition)
  if (!result.ok) throw definitionInvalid(result)
  if (latest && sameDefinition(latest.definition, definition)) return latest
  const taken = versionsOf(rt.db, app.id).find((v) => v.schemaVersion === definition.schemaVersion)
  if (taken) {
    throw new ApiError(`Version ${definition.schemaVersion} is already used by revision ${String(taken.revision)}`, 409, {
      code: 'SCHEMA_VERSION_TAKEN',
      details: { revision: taken.revision },
    })
  }
  const chosen = parseSemver(definition.schemaVersion)
  const previous = latest && parseSemver(latest.schemaVersion)
  if (latest && chosen && previous && compareSemver(chosen, previous) <= 0) {
    const { suggested } = result.versionSuggestion
    throw new ApiError(`Version ${definition.schemaVersion} must be greater than the latest version ${latest.schemaVersion}`, 409, {
      code: 'SCHEMA_VERSION_NOT_GREATER',
      details: { latestSchemaVersion: latest.schemaVersion, suggested },
    })
  }
  const { compiled, publicSchema } = compileDefinition(definition)
  const record: SchemaVersionRecord = {
    id: newUuid(rt.db),
    appId: app.id,
    revision: (latestRevision ?? 0) + 1,
    schemaVersion: definition.schemaVersion,
    source: request.source,
    sourceUrl: request.sourceUrl,
    createdAt: rt.nowIso(),
    createdBy: rt.actor() ?? 'system',
    definition: structuredClone(definition),
    compiled,
    publicSchema,
    warnings: result.warnings,
    versionSuggestion: result.versionSuggestion,
  }
  rt.db.schemaVersions.push(record)
  // An app's first version is activated with it, recorded as an activation by the saver (§3.4 rule 6).
  if (app.activeRevision === null) activate(rt, app, record)
  return record
}

/**
 * Makes `record` the app's schema in use (contract v5 §8.1a): the app's schema, every content's stored mirror, and an
 * activation record. No content version changes.
 */
export function activate(rt: MockRuntime, app: AppRecord, record: SchemaVersionRecord): void {
  const previousRevision = app.activeRevision
  app.activeRevision = record.revision
  app.schema = structuredClone(record.compiled)
  app.schemaVersion = record.schemaVersion
  app.legacyProblems = []
  for (const content of rt.db.appContents.filter((c) => c.appId === app.id)) syncMirror(rt.db, app, content)
  rt.db.schemaActivations.push({
    id: newUuid(rt.db),
    appId: app.id,
    revision: record.revision,
    schemaVersion: record.schemaVersion,
    previousRevision,
    activatedAt: rt.nowIso(),
    activatedBy: rt.actor() ?? 'system',
  })
}

/** The contents that block activating `revision` (§8.1a), by name, language and id. */
export function blockingFor(db: MockDb, appId: string, revision: number): BlockingContent[] {
  return db.appContents
    .filter((c) => c.appId === appId)
    .flatMap((c): BlockingContent[] => {
      const missing = !db.contentVersions.some((v) => v.contentId === c.id && v.schemaRevision === revision)
      if (missing) return [{ contentId: c.id, name: c.name, langCode: c.langCode, reason: 'missing-version' }]
      return c.previousReleaseEdit ? [{ contentId: c.id, name: c.name, langCode: c.langCode, reason: 'previous-release-edit' }] : []
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.langCode.localeCompare(b.langCode) || a.contentId.localeCompare(b.contentId))
}

function readiness(db: MockDb, app: AppRecord, revision: number): ActivationReadiness {
  const blocking = blockingFor(db, app.id, revision)
  return { revision, active: app.activeRevision === revision, ready: blocking.length === 0, blocking }
}

/** 422 `SCHEMA_FETCH_FAILED` (contract v2 §4): names the address and the reason. */
export function schemaFetchFailed(schemaUrl: string, reason: string): ApiError {
  return new ApiError(`Could not fetch the app schema from ${schemaUrl}: ${reason}`, 422, { code: 'SCHEMA_FETCH_FAILED' })
}

/** The app's own schema, fetched once through the runtime's stand-in (contract §8.1 import `app-url`). */
export function fetchAppSchema(rt: MockRuntime, appUrl: string): { schema: unknown; schemaUrl: string } {
  const schemaUrl = schemaUrlFor(appUrl) ?? appUrl
  try {
    return { schema: rt.options.fetchSchema(schemaUrl), schemaUrl }
  } catch (error) {
    throw schemaFetchFailed(schemaUrl, error instanceof Error ? error.message : String(error))
  }
}

/** Imports a JSON Schema for an app (contract §4, §8.1): the definition, its check, and where it came from. */
export function importFor(db: MockDb, appId: string, schema: unknown, source: ImportedFrom, sourceUrl: string | null): ImportResult {
  const imported = importJsonSchema(schema)
  const check = checkAgainstLatest(db, appId, imported.definition)
  return { ...check, warnings: [...imported.warnings, ...check.warnings], definition: imported.definition, source, sourceUrl }
}

/** Git Issue 119: the app's proposal as the API reads it, checked against the latest version now. */
function proposalOf(db: MockDb, appId: string): SchemaProposal {
  const record = db.schemaProposals.find((p) => p.appId === appId)
  // As the API: a proposal from an engine the app is no longer linked to (re-linked or unlinked) is stale, so none.
  const app = db.apps.find((a) => a.id === appId)
  if (!record || !app || record.engineSlug !== app.engineSlug) throw notFound(`App ${appId} has no schema proposal`)
  const check = checkAgainstLatest(db, appId, record.definition)
  return {
    ...check,
    warnings: [...record.warnings, ...check.warnings],
    definition: structuredClone(record.definition),
    source: 'import-upload',
    sourceUrl: null,
    appId,
    contentItemId: record.contentItemId,
    engineSlug: record.engineSlug,
    uploadedBy: record.uploadedBy,
    createdAt: record.createdAt,
  }
}

function requireRevision(value: number): number {
  if (!Number.isInteger(value) || value < 1) throw badRequest('revision must be an integer ≥ 1')
  return value
}

function findVersion(db: MockDb, appId: string, revision: number): SchemaVersionRecord {
  const record = versionsOf(db, appId).find((v) => v.revision === revision)
  if (!record) throw notFound('Schema version not found')
  return record
}

export function mockSchemas(rt: MockRuntime): SchemasApi {
  return {
    active: (appId) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        if (app.activeRevision === null) throw notFound('This app has no schema version yet')
        return toVersion(rt.db, findVersion(rt.db, appId, app.activeRevision))
      }),
    versions: (appId) =>
      rt.call('signed-in', () => {
        findApp(rt.db, appId)
        return versionsOf(rt.db, appId)
          .reverse()
          .map((v) => toVersionSummary(rt.db, v))
      }),
    version: (appId, revision) =>
      rt.call('signed-in', () => {
        findApp(rt.db, appId)
        return toVersion(rt.db, findVersion(rt.db, appId, requireRevision(revision)))
      }),
    save: (appId, input) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, appId)
        const definition = requireDefinition(input.definition)
        const record = saveVersion(rt, app, {
          definition,
          baseRevision: input.baseRevision,
          source: input.importedFrom?.source ?? 'builder',
          sourceUrl: input.importedFrom?.sourceUrl ?? null,
        })
        app.updatedAt = rt.nowIso()
        return toVersion(rt.db, record)
      }),
    check: (appId, definition) =>
      rt.call('admin', () => {
        findApp(rt.db, appId)
        return checkAgainstLatest(rt.db, appId, requireDefinition(definition))
      }),
    activate: (appId, revision) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, appId)
        const record = findVersion(rt.db, appId, requireRevision(revision))
        if (app.activeRevision !== record.revision) {
          const blocking = blockingFor(rt.db, appId, record.revision)
          if (blocking.length) {
            const n = blocking.length
            throw new ApiError(`${String(n)} content${n === 1 ? '' : 's'} have no version for revision ${String(record.revision)}`, 409, {
              code: 'ACTIVATION_BLOCKED',
              details: { revision: record.revision, blocking },
            })
          }
          activate(rt, app, record)
          app.updatedAt = rt.nowIso()
        }
        return toVersion(rt.db, record)
      }),
    readiness: (appId, revision) =>
      rt.call('signed-in', () => {
        const app = findApp(rt.db, appId)
        return readiness(rt.db, app, findVersion(rt.db, appId, requireRevision(revision)).revision)
      }),
    activations: (appId) =>
      rt.call('signed-in', () => {
        findApp(rt.db, appId)
        return rt.db.schemaActivations
          .filter((a) => a.appId === appId)
          .reverse()
          .map((a) => ({ ...a }))
      }),
    importSchema: (appId, from) =>
      rt.call('admin', () => {
        const app = findApp(rt.db, appId)
        if (from.from === 'upload') return importFor(rt.db, appId, structuredClone(from.schema), 'import-upload', null)
        const { schema, schemaUrl } = fetchAppSchema(rt, app.url)
        return importFor(rt.db, appId, schema, 'import-app-url', schemaUrl)
      }),
    // The API answers 404 without a proposal or app; the HTTP client reads that as null, and so does the mock.
    proposal: (appId) =>
      rt.call('signed-in', () => {
        const record = rt.db.schemaProposals.find((p) => p.appId === appId)
        const app = rt.db.apps.find((a) => a.id === appId)
        return record && app && record.engineSlug === app.engineSlug ? proposalOf(rt.db, appId) : null
      }),
    dismissProposal: (appId, contentItemId) =>
      rt.call('admin', () => {
        findApp(rt.db, appId)
        const stored = proposalOf(rt.db, appId)
        if (stored.contentItemId !== contentItemId) {
          throw new ApiError(`The schema proposal of app ${appId} is now upload ${stored.contentItemId}'s, not upload ${contentItemId}'s: read it again`, 409, {
            code: 'SCHEMA_PROPOSAL_REPLACED',
            details: { contentItemId: stored.contentItemId },
          })
        }
        rt.db.schemaProposals = rt.db.schemaProposals.filter((p) => p.appId !== appId)
      }),
  }
}

/** Why an app needs an import (contract §8.2 `schemaProblems`): its stored schema could not become a version. */
export function needsImportProblems(schema: JsonObject): Problem[] {
  try {
    const imported = importJsonSchema(schema)
    return [...checkDefinition(imported.definition).errors]
  } catch (error) {
    return [{ code: 'IMPORT_FAILED', severity: 'error', message: error instanceof Error ? error.message : String(error) }]
  }
}


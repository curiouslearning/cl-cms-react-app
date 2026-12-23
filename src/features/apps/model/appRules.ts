import { ApiError, SCHEMA_MISSING } from '@/shared/api'
import { hasUserinfo, schemaUrlFor } from '@/shared/api/schemaUrl'

/** Addresses of the Apps section (spec 008). */
export const APPS_PATH = '/apps'
export const NEW_APP_PATH = '/apps/new'
export const appPath = (id: string) => `/apps/${encodeURIComponent(id)}`
export const appEditPath = (id: string) => `${appPath(id)}/edit`
/** The schema builder (spec 013); `from` opens an older revision's definition (research R18). */
export const appSchemaPath = (id: string, from?: number) => `${appPath(id)}/schema${from === undefined ? '' : `?from=${String(from)}`}`
/** The schema builder with its Import dialog open (contract v5.1 §10: an app without a schema offers importing one). */
export const appSchemaImportPath = (id: string) => `${appPath(id)}/schema?import=1`

/** Whether an app was created without a schema (contract v5.1 §7.1 `SCHEMA_MISSING`): it needs a first version. */
export const hasNoSchema = (app: { readonly schemaProblems: readonly { readonly code: string }[] }) =>
  app.schemaProblems.some((p) => p.code === SCHEMA_MISSING)

/** The versions list and one version's page (spec 013, US2 scenarios 9–10). */
export const appSchemaVersionsPath = (id: string) => `${appPath(id)}/schema/versions`
export const appSchemaVersionPath = (id: string, revision: number) => `${appSchemaVersionsPath(id)}/${String(revision)}`

export const APP_NAME_MAX = 100

/** Why an app name can't be saved, or `null` when it can (it is trimmed). */
export function appNameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Name is required.'
  if (trimmed.length > APP_NAME_MAX) return `Name must be at most ${String(APP_NAME_MAX)} characters.`
  return null
}

/** Why an app URL can't be saved, or `null` when it can: an absolute http(s) address. */
export function appUrlProblem(url: string): string | null {
  if (!url.trim()) return 'URL is required.'
  if (schemaUrlFor(url.trim()) === null) return 'URL must be an absolute http or https address, e.g. https://example.org/.'
  // The API refuses credentials in an app URL (amended contract §4).
  return hasUserinfo(url.trim()) ? 'URL must not contain a username or password.' : null
}

/** A file-name-safe form of an app name: lower case, runs of other characters as `-` (`app` when nothing is left). */
export function slug(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return s || 'app'
}

/** The downloaded schema's file name (research R6): `<slug>-schema-<version>.json`. */
export function schemaFileName(appName: string, version: string): string {
  return `${slug(appName)}-schema-${version.replace(/[^A-Za-z0-9.-]+/g, '-')}.json`
}

/** An app's content page, and the new-content page (carrying a language filter as `?lang=`). */
export const contentPath = (appId: string, contentId: string, schemaRevision?: number) =>
  `${appPath(appId)}/contents/${encodeURIComponent(contentId)}${schemaRevision === undefined ? '' : `?schemaRevision=${String(schemaRevision)}`}`
/** A content's pending draft for a revision (Git Issue 120): read only, never live. */
export const draftPath = (appId: string, contentId: string, schemaRevision: number) => `${contentPath(appId, contentId, schemaRevision)}&draft=true`
export const newContentPath = (appId: string, langCode = '') =>
  `${appPath(appId)}/contents/new${langCode ? `?lang=${encodeURIComponent(langCode)}` : ''}`

/**
 * Whether loading an app or content by the id in the address failed because there is no such thing: a 404, or the
 * API's 400 for an id that isn't a valid one (a GET has no body, so its 400 is about the id).
 */
export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400)
}

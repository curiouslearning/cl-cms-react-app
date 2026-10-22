import { ApiError, type JsonObject } from '@/shared/api'
import { hasUserinfo, schemaUrlFor } from '@/shared/api/schemaUrl'

/** Addresses of the Apps section (spec 008). */
export const APPS_PATH = '/apps'
export const NEW_APP_PATH = '/apps/new'
export const appPath = (id: string) => `/apps/${encodeURIComponent(id)}`
export const appEditPath = (id: string) => `${appPath(id)}/edit`
/** The schema builder (spec 013); `from` opens an older revision's definition (research R18). */
export const appSchemaPath = (id: string, from?: number) => `${appPath(id)}/schema${from === undefined ? '' : `?from=${String(from)}`}`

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

/** A schema file read in the browser (research R5). */
export type SchemaReading =
  | { readonly ok: true; readonly schema: JsonObject; readonly version: string }
  | { readonly ok: false; readonly problem: string }

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads a schema file's text: a JSON object with a string `x-schema-version`, or why it can't be used. */
export function readSchema(text: string): SchemaReading {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    return { ok: false, problem: `The file isn't valid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (!isJsonObject(value)) return { ok: false, problem: 'The schema must be a JSON object.' }
  const version = value['x-schema-version']
  if (typeof version !== 'string' || !version) return { ok: false, problem: 'The schema has no string "x-schema-version".' }
  return { ok: true, schema: value, version }
}

/** Where an app's schema comes from on save (research R17). `keep` is offered on edit only. */
export type SchemaSource = 'app' | 'file' | 'keep'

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
export const contentPath = (appId: string, contentId: string) => `${appPath(appId)}/contents/${encodeURIComponent(contentId)}`
export const newContentPath = (appId: string, langCode = '') =>
  `${appPath(appId)}/contents/new${langCode ? `?lang=${encodeURIComponent(langCode)}` : ''}`

/** A content validated against another schema version than its app's current one (US4 scenario 4). */
export function isOutdated(content: { readonly schemaVersion: string }, app: { readonly schemaVersion: string }): boolean {
  return content.schemaVersion !== app.schemaVersion
}

/**
 * Whether loading an app or content by the id in the address failed because there is no such thing: a 404, or the
 * API's 400 for an id that isn't a valid one (a GET has no body, so its 400 is about the id).
 */
export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400)
}

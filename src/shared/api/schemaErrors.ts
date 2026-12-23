import { ApiError } from './errors'
import { array, decode, number, string, type Decoder } from './http/decode'
import { blockingContent, problem, versionSuggestion } from './http/schemaDto'
import type { BlockingContent, Problem, VersionSuggestion } from './types'

/**
 * Typed readers for the refusals of contract v5 §7.2 (spec 013, research R3): pages catch an `ApiError` and ask what it
 * means, instead of parsing messages.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** How many contents use a grapheme, sound or word whose delete was refused (409 `REFERENCED`), else `null`. */
export function referencedCountOf(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.code !== 'REFERENCED' || !isRecord(error.details)) return null
  const count = error.details['contentCount']
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : null
}

/** Git Issue 119: a dismissal found the proposal replaced by a newer upload's (409 `SCHEMA_PROPOSAL_REPLACED`). */
export const proposalReplacedOf = (error: unknown): boolean => error instanceof ApiError && error.status === 409 && error.code === 'SCHEMA_PROPOSAL_REPLACED'

/** Why a schema save was refused (contract §8.1, §7.2), as the builder handles it. */
export type SaveFailure =
  | {
      readonly kind: 'definition-invalid'
      readonly errors: readonly Problem[]
      readonly warnings: readonly Problem[]
      readonly versionSuggestion: VersionSuggestion | null
    }
  | { readonly kind: 'revision-conflict'; readonly latestRevision: number | null }
  | { readonly kind: 'version-taken'; readonly revision: number | null }
  | { readonly kind: 'version-not-greater'; readonly latestSchemaVersion: string | null; readonly suggested: string | null }

/** Decodes `value` or answers `fallback` (details are the server's; a malformed part is ignored, not fatal). */
function read<T, F>(decoder: Decoder<T>, value: unknown, fallback: F): T | F {
  try {
    return decode(decoder, value)
  } catch {
    return fallback
  }
}

function field<T>(details: unknown, key: string, decoder: Decoder<T>): T | null {
  return isRecord(details) ? read(decoder, details[key], null) : null
}

/** The save refusal an error is, or `null` for any other failure (shown as its message). */
export function saveFailureOf(error: unknown): SaveFailure | null {
  if (!(error instanceof ApiError)) return null
  const { details } = error
  switch (error.code) {
    case 'SCHEMA_DEFINITION_INVALID':
      return {
        kind: 'definition-invalid',
        errors: field(details, 'errors', array(problem)) ?? [],
        warnings: field(details, 'warnings', array(problem)) ?? [],
        versionSuggestion: field(details, 'versionSuggestion', versionSuggestion),
      }
    case 'SCHEMA_REVISION_CONFLICT':
      return { kind: 'revision-conflict', latestRevision: field(details, 'latestRevision', number) }
    case 'SCHEMA_VERSION_TAKEN':
      return { kind: 'version-taken', revision: field(details, 'revision', number) }
    case 'SCHEMA_VERSION_NOT_GREATER':
      return {
        kind: 'version-not-greater',
        latestSchemaVersion: field(details, 'latestSchemaVersion', string),
        suggested: field(details, 'suggested', string),
      }
    default:
      return null
  }
}

/** Why a content-version request was refused (contract v5 §7.2), as the content page handles it. */
export type ContentVersionFailure =
  | { readonly kind: 'schema-revision-unknown'; readonly schemaRevision: number | null }
  | { readonly kind: 'content-version-unknown'; readonly contentVersionId: string | null }
  | { readonly kind: 'content-version-missing'; readonly schemaRevision: number | null }

/** The content-version refusal an error is, or `null` for any other failure. */
export function contentVersionFailureOf(error: unknown): ContentVersionFailure | null {
  if (!(error instanceof ApiError)) return null
  const { details } = error
  switch (error.code) {
    case 'SCHEMA_REVISION_UNKNOWN':
      return { kind: 'schema-revision-unknown', schemaRevision: field(details, 'schemaRevision', number) }
    case 'CONTENT_VERSION_UNKNOWN':
      return { kind: 'content-version-unknown', contentVersionId: field(details, 'contentVersionId', string) }
    case 'CONTENT_VERSION_MISSING':
      return { kind: 'content-version-missing', schemaRevision: field(details, 'schemaRevision', number) }
    default:
      return null
  }
}

/** The contents an activation was refused for (409 `ACTIVATION_BLOCKED`, contract v5 §8.1a), or `null`. */
export function activationBlockedOf(error: unknown): { readonly revision: number | null; readonly blocking: readonly BlockingContent[] } | null {
  if (!(error instanceof ApiError) || error.code !== 'ACTIVATION_BLOCKED') return null
  return { revision: field(error.details, 'revision', number), blocking: field(error.details, 'blocking', array(blockingContent)) ?? [] }
}

/** Which app holds the engine, from a 409 `ENGINE_ALREADY_LINKED` (API spec 040); `null` for any other failure. */
export interface EngineLinked {
  readonly engineSlug: string
  readonly appId: string | null
  readonly appName: string | null
}

export function engineLinkedOf(error: unknown): EngineLinked | null {
  if (!(error instanceof ApiError) || error.code !== 'ENGINE_ALREADY_LINKED') return null
  const engineSlug = field(error.details, 'engineSlug', string)
  if (engineSlug === null) return null
  return { engineSlug, appId: field(error.details, 'appId', string), appName: field(error.details, 'appName', string) }
}

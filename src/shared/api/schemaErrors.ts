import { ApiError } from './errors'
import { array, decode, number, string, type Decoder } from './http/decode'
import { problem, versionSuggestion } from './http/schemaDto'
import type { Problem, VersionSuggestion } from './types'

/**
 * Typed readers for the refusals of contract v4 §7.2 (spec 013, research R3): pages catch an `ApiError` and ask what it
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

/** Why a schema save was refused (contract §8.1, §7.2), as the builder handles it. */
export type SaveFailure =
  | {
      readonly kind: 'definition-invalid'
      readonly errors: readonly Problem[]
      readonly warnings: readonly Problem[]
      readonly versionSuggestion: VersionSuggestion | null
    }
  | { readonly kind: 'revision-conflict'; readonly currentRevision: number | null }
  | { readonly kind: 'version-taken'; readonly revision: number | null }
  | { readonly kind: 'version-not-greater'; readonly currentSchemaVersion: string | null; readonly suggested: string | null }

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
      return { kind: 'revision-conflict', currentRevision: field(details, 'currentRevision', number) }
    case 'SCHEMA_VERSION_TAKEN':
      return { kind: 'version-taken', revision: field(details, 'revision', number) }
    case 'SCHEMA_VERSION_NOT_GREATER':
      return {
        kind: 'version-not-greater',
        currentSchemaVersion: field(details, 'currentSchemaVersion', string),
        suggested: field(details, 'suggested', string),
      }
    default:
      return null
  }
}

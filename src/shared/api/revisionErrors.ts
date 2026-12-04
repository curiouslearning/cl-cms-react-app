import { ApiError, errorMessage, NetworkError } from './errors'
import type { MissingFile } from './types'

/**
 * A typed reader for the publish refusals of the API's spec 032 (spec 021, contracts/revisions-api.md): the page asks
 * what a refusal means instead of parsing its message. The details are the server's: a malformed part falls back
 * (`null`, `[]`, `false`), it never throws.
 */

/** What every refusal that got an answer carries. `liveChanged` is the contract's flag, `false` when absent. */
interface Answered {
  readonly message: string
  /** The failed attempt's revision number (`details.revision`), when sent. */
  readonly revision: number | null
  /** The language files already written (`details.written`). */
  readonly written: readonly string[]
  readonly liveChanged: boolean
}

export type PublishError =
  | (Answered & { readonly code: 'PUBLISH_RUNNING'; readonly startedBy: string | null; readonly startedAt: string | null })
  | (Answered & { readonly code: 'PUBLISH_TAKEN_OVER'; readonly indexWritten: boolean })
  | (Answered & { readonly code: 'MISSING_FILES'; readonly missing: readonly MissingFile[] })
  | (Answered & {
      readonly code: 'NOTHING_TO_PUBLISH' | 'V2_INVALID_FILE' | 'STORAGE_UNAVAILABLE' | 'PUBLISH_WRITE_FAILED' | 'PUBLISH_INTERRUPTED'
    })
  /** Any other refusal (a 403 for a role or a bearer token, a 500, an unknown code). */
  | (Answered & { readonly code: 'other'; readonly status: number | null })
  /** The request got no answer: whether the publish ran is unknown. */
  | { readonly code: 'no-answer'; readonly message: string }
  /**
   * An answer that can't say whether anything was written (spec D2, T012): a success whose body couldn't be read (the
   * publish ran), or a 5xx without one of the contract's publish codes (a gateway's timeout page, an unexpected error).
   */
  | { readonly code: 'unknown'; readonly message: string; readonly status: number | null }

const SIMPLE = ['NOTHING_TO_PUBLISH', 'V2_INVALID_FILE', 'STORAGE_UNAVAILABLE', 'PUBLISH_WRITE_FAILED', 'PUBLISH_INTERRUPTED'] as const
type SimpleCode = (typeof SIMPLE)[number]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null)

const integer = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) ? value : null)

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

/** The files of a `MISSING_FILES`; an entry without a `path` or `kind` is dropped. */
function missingFiles(value: unknown): MissingFile[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry: unknown): MissingFile[] => {
    if (!isRecord(entry)) return []
    const path = text(entry['path'])
    const kind = text(entry['kind'])
    if (path === null || kind === null) return []
    return [
      {
        path,
        kind,
        langCode: text(entry['langCode']),
        appId: text(entry['appId']),
        engine: text(entry['engine']),
        packId: text(entry['packId']),
      },
    ]
  })
}

const isSimple = (code: string): code is SimpleCode => SIMPLE.some((c) => c === code)

/** Every publish code of the contract's table. */
const KNOWN: readonly string[] = ['PUBLISH_RUNNING', 'PUBLISH_TAKEN_OVER', 'MISSING_FILES', ...SIMPLE]

/** What a failed `revisions.publish()` means. */
export function readPublishError(error: unknown): PublishError {
  if (error instanceof NetworkError) return { code: 'no-answer', message: error.message }
  if (!(error instanceof ApiError)) {
    return { code: 'other', message: errorMessage(error), status: null, revision: null, written: [], liveChanged: false }
  }
  const status = error.status ?? 0
  const known = error.code !== null && KNOWN.some((c) => c === error.code)
  if ((status >= 200 && status < 300) || (status >= 500 && !known)) return { code: 'unknown', message: error.message, status: error.status }
  const details = isRecord(error.details) ? error.details : {}
  const answered: Answered = {
    message: error.message,
    revision: integer(details['revision']),
    written: strings(details['written']),
    liveChanged: details['liveChanged'] === true,
  }
  const code = error.code ?? ''
  if (code === 'PUBLISH_RUNNING') {
    return { ...answered, code, startedBy: text(details['startedBy']), startedAt: text(details['startedAt']) }
  }
  if (code === 'PUBLISH_TAKEN_OVER') return { ...answered, code, indexWritten: details['indexWritten'] === true }
  if (code === 'MISSING_FILES') return { ...answered, code, missing: missingFiles(details['missing']) }
  if (isSimple(code)) return { ...answered, code }
  return { ...answered, code: 'other', status: error.status }
}

/**
 * A rollback refusal (spec 025, the API's spec 036): the three refusals about the target, or any code it shares with
 * publish (read as `readPublishError` reads it). None of the target refusals created a revision.
 */
export type RollbackError =
  | {
      readonly code: 'ROLLBACK_TARGET_NOT_PUBLISHED'
      readonly message: string
      readonly number: number | null
      /** `failed` or `running`, as sent. */
      readonly state: string | null
    }
  | { readonly code: 'ROLLBACK_TARGET_LIVE'; readonly message: string; readonly number: number | null }
  | { readonly code: 'NOT_FOUND'; readonly message: string }
  | PublishError

/** What a failed `revisions.rollback()` means. */
export function readRollbackError(error: unknown): RollbackError {
  if (!(error instanceof ApiError)) return readPublishError(error)
  const details = isRecord(error.details) ? error.details : {}
  if (error.code === 'ROLLBACK_TARGET_NOT_PUBLISHED') {
    return { code: error.code, message: error.message, number: integer(details['number']), state: text(details['state']) }
  }
  if (error.code === 'ROLLBACK_TARGET_LIVE') return { code: error.code, message: error.message, number: integer(details['number']) }
  if (error.status === 404) return { code: 'NOT_FOUND', message: error.message }
  return readPublishError(error)
}

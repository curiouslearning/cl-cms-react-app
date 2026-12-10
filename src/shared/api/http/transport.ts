import { ApiError, NetworkError, SessionExpiredError } from '../errors'
import type { ValidationIssue } from '../types'
import { decode, DecodeError, isRecord, type Decoder } from './decode'

/** The part of `fetch` the client uses; injectable for tests. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface SendOptions {
  readonly query?: Readonly<Record<string, string>>
  /** Sent as JSON. */
  readonly body?: unknown
  /** Sent as `multipart/form-data` (the browser sets the boundary). Not combined with `body`. */
  readonly form?: FormData
  /** Extra request headers, e.g. `Idempotency-Key`. */
  readonly headers?: Readonly<Record<string, string>>
}

export interface Transport {
  /** Sends a request and decodes its JSON answer. */
  request<T>(method: Method, path: string, decoder: Decoder<T>, options?: SendOptions): Promise<T>
  /** Sends a request whose answer body is not needed (201/202/204). */
  send(method: Method, path: string, options?: SendOptions): Promise<void>
  /** Sends a request whose answer may have no body (spec 023, research R2): `null` for 204, else the decoded JSON. */
  requestOrEmpty<T>(method: Method, path: string, decoder: Decoder<T>, options?: SendOptions): Promise<T | null>
  /** Sends a request and returns its answer's body as sent (a file to save byte for byte, e.g. a language's UI text). */
  text(method: Method, path: string, options?: SendOptions): Promise<string>
}

export interface TransportOptions {
  /** Origin (and optional path) of the API; `''` = same origin. No trailing slash. */
  readonly baseUrl: string
  readonly fetch: FetchLike
}

const UNEXPECTED = 'The CMS server sent an unexpected answer'

/**
 * The first entry of the envelope's `details`, when it says more than `message` does (spec 007, T034): the API answers
 * a request that fails its schema with the generic "Request validation failed" and puts the field and the reason in
 * `details` (`{ path, message }`). Returns e.g. `text: Text is required`, plus how many more there are.
 */
function firstDetail(details: unknown, message: string): string | null {
  if (!Array.isArray(details)) return null
  const [first, ...rest]: unknown[] = details
  if (!isRecord(first) || typeof first['message'] !== 'string' || first['message'] === message) return null
  const path = Array.isArray(first['path']) ? first['path'].filter((p) => typeof p === 'string' || typeof p === 'number') : []
  const where = path.length ? `${path.join('.')}: ` : ''
  const more = rest.length ? ` (and ${String(rest.length)} more)` : ''
  return `${where}${first['message']}${more}`
}

/** A JSON pointer for a Zod-style path array: `['Levels', 0]` → `/Levels/0` (`~` and `/` escaped). */
function pointer(path: readonly (string | number)[]): string {
  return path.map((part) => `/${String(part).replaceAll('~', '~0').replaceAll('/', '~1')}`).join('')
}

/**
 * The problems of a document the server rejected (spec 008, research R2): the contract's `error.errors`, else the
 * project's `error.details`, keeping the `{ path, message }` entries; `path` a JSON pointer or a Zod-style array.
 */
function issuesOf(error: Record<string, unknown>): ValidationIssue[] {
  const list: unknown = Array.isArray(error['errors']) ? error['errors'] : error['details']
  if (!Array.isArray(list)) return []
  return list.flatMap((entry: unknown): ValidationIssue[] => {
    if (!isRecord(entry) || typeof entry['message'] !== 'string') return []
    const message = entry['message']
    // A reference problem names its code (spec 013, contract §7.2).
    const code = typeof entry['code'] === 'string' ? { code: entry['code'] } : {}
    const path: unknown = entry['path']
    if (typeof path === 'string') return [{ path, message, ...code }]
    if (Array.isArray(path)) {
      const parts = path.filter((p): p is string | number => typeof p === 'string' || typeof p === 'number')
      return [{ path: pointer(parts), message, ...code }]
    }
    return []
  })
}

interface Envelope {
  readonly message: string
  readonly issues: readonly ValidationIssue[]
  readonly code: string | null
  readonly details: unknown
}

/**
 * `{ error: { message, details? } }` (the contract's envelope), else `null`. A 422 keeps its message and lists its
 * problems apart (spec 008); other answers add their first detail to the message (spec 007, T034).
 */
async function envelopeOf(response: Response): Promise<Envelope | null> {
  try {
    const body: unknown = JSON.parse(await response.text())
    const error = isRecord(body) ? body['error'] : undefined
    const message = isRecord(error) ? error['message'] : undefined
    if (isRecord(error) && typeof message === 'string') {
      const code = typeof error['code'] === 'string' ? error['code'] : null
      const details: unknown = error['details']
      if (response.status === 422) return { message, issues: issuesOf(error), code, details }
      const detail = firstDetail(details, message)
      return { message: detail ? `${message}: ${detail}` : message, issues: [], code, details }
    }
  } catch {
    // Not JSON (a proxy's HTML page, an empty body).
  }
  return null
}

/** Whole seconds from a `Retry-After` header (the contract sends seconds), or `null`. */
function retryAfterSeconds(response: Response): number | null {
  const value = response.headers.get('Retry-After')
  if (value === null || !/^\d+$/.test(value.trim())) return null
  return Number(value.trim())
}

/** Every error answer that has a request id shows it, so the person can quote it in a report (spec 005, FR-004). */
function withRequestId(message: string, requestId: string | null): string {
  return requestId ? `${message} (request ${requestId})` : message
}

/**
 * The message for a non-2xx answer (research §R12): the envelope's message (or a fallback), when to try again for
 * 429 and an in-progress 409, and the request id when the answer has one (spec 005 widened this from 5xx and 429).
 */
async function failure(response: Response): Promise<ApiError> {
  const status = response.status
  const requestId = response.headers.get('X-Request-Id')
  const envelope = await envelopeOf(response)
  let message = envelope?.message ?? (status === 429 ? 'Too many requests.' : `HTTP ${String(status)}`)
  const retryAfter = retryAfterSeconds(response)
  if (retryAfter !== null && (status === 429 || status === 409)) message = `${message} Try again in ${String(retryAfter)} s.`
  message = withRequestId(message, requestId)
  return new ApiError(message, status, {
    requestId,
    retryAfter,
    ...(envelope?.issues.length ? { issues: envelope.issues } : {}),
    code: envelope?.code ?? null,
    details: envelope?.details,
  })
}

/**
 * HTTP plumbing shared by every namespace (contracts/http-mapping.md → Transport rules): credentials, JSON, and the
 * mapping of failures to `NetworkError`, `SessionExpiredError` and `ApiError`.
 */
export function createTransport({ baseUrl, fetch }: TransportOptions): Transport {
  const exchange = async (method: Method, path: string, options: SendOptions): Promise<Response> => {
    const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : ''
    const hasJson = options.body !== undefined
    const headers: Record<string, string> = { Accept: 'application/json', ...options.headers }
    if (hasJson) headers['Content-Type'] = 'application/json'
    const body = options.form ?? (hasJson ? JSON.stringify(options.body) : undefined)
    const init: RequestInit = { method, credentials: 'include', headers, ...(body === undefined ? {} : { body }) }
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}${query}`, init)
    } catch (cause) {
      throw new NetworkError(undefined, { cause })
    }
    if (response.status === 401) throw new SessionExpiredError()
    if (!response.ok) throw await failure(response)
    return response
  }

  const read = async <T>(response: Response, decoder: Decoder<T>): Promise<T> => {
    let text: string
    try {
      text = await response.text()
    } catch (cause) {
      throw new NetworkError(undefined, { cause })
    }
    const requestId = response.headers.get('X-Request-Id')
    const unexpected = (detail: string) =>
      new ApiError(withRequestId(`${UNEXPECTED} (${detail}).`, requestId), response.status, { requestId })
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      throw unexpected('not JSON')
    }
    try {
      return decode(decoder, json)
    } catch (error) {
      if (error instanceof DecodeError) throw unexpected(error.message)
      throw error
    }
  }

  return {
    async request(method, path, decoder, options = {}) {
      return read(await exchange(method, path, options), decoder)
    },
    async send(method, path, options = {}) {
      await exchange(method, path, options)
    },
    async requestOrEmpty(method, path, decoder, options = {}) {
      const response = await exchange(method, path, options)
      return response.status === 204 ? null : read(response, decoder)
    },
    async text(method, path, options = {}) {
      const response = await exchange(method, path, options)
      try {
        return await response.text()
      } catch (cause) {
        throw new NetworkError(undefined, { cause })
      }
    },
  }
}

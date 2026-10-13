import { ApiError, NetworkError, SessionExpiredError } from '../errors'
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

/** `{ error: { message, details? } }` (the contract's envelope), else `null`. */
async function envelopeMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = JSON.parse(await response.text())
    if (isRecord(body) && isRecord(body['error']) && typeof body['error']['message'] === 'string') {
      const message = body['error']['message']
      const detail = firstDetail(body['error']['details'], message)
      return detail ? `${message}: ${detail}` : message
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
  let message = (await envelopeMessage(response)) ?? (status === 429 ? 'Too many requests.' : `HTTP ${String(status)}`)
  const retryAfter = retryAfterSeconds(response)
  if (retryAfter !== null && (status === 429 || status === 409)) message = `${message} Try again in ${String(retryAfter)} s.`
  message = withRequestId(message, requestId)
  return new ApiError(message, status, { requestId, retryAfter })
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

  return {
    async request(method, path, decoder, options = {}) {
      const response = await exchange(method, path, options)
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
    },
    async send(method, path, options = {}) {
      await exchange(method, path, options)
    },
  }
}

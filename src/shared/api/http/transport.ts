import { ApiError, NetworkError, SessionExpiredError } from '../errors'
import { decode, DecodeError, isRecord, type Decoder } from './decode'

/** The part of `fetch` the client uses; injectable for tests. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export interface SendOptions {
  readonly query?: Readonly<Record<string, string>>
  /** Sent as JSON. */
  readonly body?: unknown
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

/** `{ error: { message } }` (the contract's envelope), else `HTTP <status>`. */
async function failureMessage(response: Response): Promise<string> {
  try {
    const body: unknown = JSON.parse(await response.text())
    if (isRecord(body) && isRecord(body['error']) && typeof body['error']['message'] === 'string') {
      return body['error']['message']
    }
  } catch {
    // Not JSON (a proxy's HTML page, an empty body): fall back to the status.
  }
  return `HTTP ${String(response.status)}`
}

/**
 * HTTP plumbing shared by every namespace (contracts/http-mapping.md → Transport rules): credentials, JSON, and the
 * mapping of failures to `NetworkError`, `SessionExpiredError` and `ApiError`.
 */
export function createTransport({ baseUrl, fetch }: TransportOptions): Transport {
  const exchange = async (method: Method, path: string, options: SendOptions): Promise<Response> => {
    const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : ''
    const hasBody = options.body !== undefined
    const init: RequestInit = {
      method,
      credentials: 'include',
      headers: hasBody
        ? { Accept: 'application/json', 'Content-Type': 'application/json' }
        : { Accept: 'application/json' },
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    }
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}${query}`, init)
    } catch (cause) {
      throw new NetworkError(undefined, { cause })
    }
    if (response.status === 401) throw new SessionExpiredError()
    if (!response.ok) throw new ApiError(await failureMessage(response), response.status)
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
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        throw new ApiError(`${UNEXPECTED} (not JSON).`, response.status)
      }
      try {
        return decode(decoder, json)
      } catch (error) {
        if (error instanceof DecodeError) throw new ApiError(`${UNEXPECTED} (${error.message}).`, response.status)
        throw error
      }
    },
    async send(method, path, options = {}) {
      await exchange(method, path, options)
    },
  }
}

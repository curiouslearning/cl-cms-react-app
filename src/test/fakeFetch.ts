import type { FetchLike } from '@/shared/api/http/transport'

export interface RecordedRequest {
  readonly method: string
  /** The full URL as passed to fetch. */
  readonly url: string
  readonly path: string
  readonly query: Readonly<Record<string, string>>
  /** Parsed JSON body, or `undefined` without one. */
  readonly body: unknown
  /** The multipart body, when one was sent. */
  readonly form: FormData | null
  readonly credentials: RequestCredentials | undefined
  readonly headers: Readonly<Record<string, string>>
}

export type Reply =
  | {
      readonly status?: number
      readonly json?: unknown
      readonly text?: string
      readonly headers?: Readonly<Record<string, string>>
    }
  | { readonly reject: unknown }

export type Route = Reply | ((request: RecordedRequest) => Reply)

const NOT_FOUND: Reply = { status: 404, json: { error: { code: 'NOT_FOUND', message: 'No such route in the fake' } } }

function headersOf(init: RequestInit): Record<string, string> {
  const out: Record<string, string> = {}
  new Headers(init.headers).forEach((value, key) => {
    out[key] = value
  })
  return out
}

function formOf(body: RequestInit['body']): FormData | null {
  return body instanceof FormData ? body : null
}

function parseBody(body: RequestInit['body']): unknown {
  if (typeof body !== 'string') return undefined
  const parsed: unknown = JSON.parse(body)
  return parsed
}

// Array.isArray does not narrow readonly arrays, hence the guard.
function isRouteList(entry: Route | readonly Route[]): entry is readonly Route[] {
  return Array.isArray(entry)
}

function pick(entry: Route | readonly Route[] | undefined, index: number): Route {
  if (entry === undefined) return NOT_FOUND
  if (!isRouteList(entry)) return entry
  return entry[Math.min(index, entry.length - 1)] ?? NOT_FOUND
}

/**
 * A recording `fetch` for contract specs. Routes are keyed `"METHOD /path"` (no query); an array of replies is used
 * in order, the last one repeating. Unknown routes answer 404 with the contract's error envelope.
 */
export function fakeFetch(routes: Readonly<Record<string, Route | readonly Route[]>> = {}) {
  const calls: RecordedRequest[] = []
  const used = new Map<string, number>()

  const fetch: FetchLike = (input, init) => {
    const url = new URL(input, 'http://cms.test')
    const query: Record<string, string> = {}
    url.searchParams.forEach((value, key) => {
      query[key] = value
    })
    const request: RecordedRequest = {
      method: init.method ?? 'GET',
      url: input,
      path: url.pathname,
      query,
      body: parseBody(init.body),
      form: formOf(init.body),
      credentials: init.credentials,
      headers: headersOf(init),
    }
    calls.push(request)
    const key = `${request.method} ${request.path}`
    const index = used.get(key) ?? 0
    used.set(key, index + 1)
    const route = pick(routes[key], index)
    const reply = typeof route === 'function' ? route(request) : route
    if ('reject' in reply) return Promise.reject(reply.reject)
    const status = reply.status ?? 200
    const body = reply.text ?? (reply.json === undefined ? null : JSON.stringify(reply.json))
    const noBody = status === 204 || status === 205 || status === 304
    return Promise.resolve(
      new Response(noBody ? null : body, {
        status,
        headers: { 'Content-Type': 'application/json', ...reply.headers },
      }),
    )
  }

  return {
    fetch,
    calls,
    /** The only recorded request; fails if there were none or several. */
    only(): RecordedRequest {
      const [call, ...rest] = calls
      if (!call || rest.length > 0) throw new Error(`expected exactly one request, got ${String(calls.length)}`)
      return call
    },
  }
}

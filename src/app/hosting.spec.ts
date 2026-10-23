import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Firebase Hosting serves the SPA and, through a rewrite, the API on the same origin (spec 010, T020; deploy runbook
 * F4). Same origin is what lets the API's SameSite=Lax session cookie reach every request and lets previews pass the
 * API's `frame-ancestors 'self'`. Hosting forwards only a cookie named `__session` to Cloud Run, so the API must name
 * its session cookie that way (runbook F1, an API change).
 */
interface Rewrite {
  readonly source: string
  readonly destination?: string
  readonly run?: { readonly serviceId: string; readonly region: string }
}
interface HeaderBlock {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}
interface FirebaseJson {
  readonly hosting: {
    readonly rewrites: readonly Rewrite[]
    readonly headers: readonly HeaderBlock[]
    readonly trailingSlash?: boolean
    readonly cleanUrls?: boolean
  }
}

function readHosting(): FirebaseJson['hosting'] {
  const parsed: unknown = JSON.parse(readFileSync(join(process.cwd(), 'firebase.json'), 'utf8'))
  // Justified cast: the file is the repo's own committed config; each test checks the fields it relies on.
  return (parsed as FirebaseJson).hosting
}

describe('Firebase Hosting: the API on the same origin (spec 010, T020)', () => {
  const hosting = readHosting()

  it('forwards /api/** to the Cloud Run API before the SPA fallback (rewrites are first-match)', () => {
    expect(hosting.rewrites[0]).toEqual({ source: '/api/**', run: { serviceId: 'cl-cms-api', region: 'us-central1' } })
    const fallback = hosting.rewrites.findIndex((r) => r.destination === '/index.html')
    expect(fallback).toBeGreaterThan(0)
  })

  it('pins no Cloud Run revision, so an API redeploy needs no Hosting redeploy', () => {
    expect(JSON.stringify(hosting.rewrites[0])).not.toContain('pinTag')
  })

  it('keeps the trailing slash of /api/** paths: trailingSlash is set only with /api/** as a Cloud Run rewrite (T021)', () => {
    // Previews are entered at /api/previews/<token>/ and load document-relative assets, so the slash must survive.
    // Firebase: "The trailingSlash attribute does not affect rewrites to dynamic content served by Cloud Functions or
    // Cloud Run" (Hosting full-config, "Control trailing slashes"). That exemption covers /api/** only while it is a
    // `run` rewrite; a static or redirect rule for /api/** would lose it.
    if (hosting.trailingSlash !== undefined) {
      const api = hosting.rewrites.find((r) => r.source === '/api/**')
      expect(api?.run).toBeDefined()
      expect(api?.destination).toBeUndefined()
    }
    expect(JSON.stringify(hosting)).not.toMatch(/"redirects"/)
  })

  it('serves the SPA for every other non-asset path, with or without a trailing slash (deep links)', () => {
    const fallback = hosting.rewrites.find((r) => r.destination === '/index.html')
    expect(fallback?.source).toBe('!/assets/**')
    expect(hosting.cleanUrls).toBe(false)
  })

  it('keeps the SPA’s caching and framing headers off API responses (the API sends its own)', () => {
    const catchAll = hosting.headers.filter((block) => block.source === '**')
    expect(catchAll).toEqual([])
    const spa = hosting.headers.find((block) => block.headers.some((h) => h.key === 'X-Frame-Options'))
    expect(spa?.source).toBe('!/api/**')
    for (const block of hosting.headers) expect(block.source.startsWith('/api')).toBe(false)
  })
})

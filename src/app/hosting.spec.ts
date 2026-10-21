import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Firebase Hosting serves the SPA and, through a rewrite, the API on the same origin (spec 010, T020; deploy runbook
 * F4). Same origin is what lets the API's `__session` cookie (SameSite=Lax) reach every request and lets previews pass
 * the API's `frame-ancestors 'self'`.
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
  readonly hosting: { readonly rewrites: readonly Rewrite[]; readonly headers: readonly HeaderBlock[] }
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

  it('keeps the SPA’s caching and framing headers off API responses (the API sends its own)', () => {
    const catchAll = hosting.headers.filter((block) => block.source === '**')
    expect(catchAll).toEqual([])
    const spa = hosting.headers.find((block) => block.headers.some((h) => h.key === 'X-Frame-Options'))
    expect(spa?.source).toBe('!/api/**')
    for (const block of hosting.headers) expect(block.source.startsWith('/api')).toBe(false)
  })
})

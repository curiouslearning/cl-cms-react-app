import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The web image's contract (spec 012-web-image), checked at config level in the gates. The behaviour itself is checked
 * against the real Caddy binary by `scripts/web-image/check-server.mjs` (research R1, R6).
 */
const root = process.cwd()
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const caddyfile = read('docker/web/Caddyfile')

interface HeaderBlock {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}

function firebasePageHeaders(): Record<string, string> {
  const parsed: unknown = JSON.parse(read('firebase.json'))
  // Justified cast: the repo's own committed config; hosting.spec.ts checks its shape.
  const blocks = (parsed as { hosting: { headers: readonly HeaderBlock[] } }).hosting.headers
  const pages = blocks.find((b) => b.headers.some((h) => h.key === 'X-Frame-Options'))
  return Object.fromEntries((pages?.headers ?? []).filter((h) => h.key !== 'Cache-Control').map((h) => [h.key, h.value]))
}

/** The `header { … }` lines of the security snippet, as key → value. */
function caddySecurityHeaders(): Record<string, string> {
  const snippet = caddyfile.match(/\(security_headers\)\s*\{\s*header\s*\{([\s\S]*?)\n\t\}/)?.[1] ?? ''
  const entries = snippet
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('-'))
    .map((line) => {
      const [key = '', ...rest] = line.split(/\s+/)
      return [key, rest.join(' ').replace(/^"|"$/g, '')] as const
    })
  return Object.fromEntries(entries)
}

const at = (text: string) => {
  const index = caddyfile.indexOf(text)
  if (index === -1) throw new Error(`Caddyfile has no ${text}`)
  return index
}

describe('web image server config (spec 012, docker/web/Caddyfile)', () => {
  it('listens on plain HTTP :8080 by default, with no admin API, no automatic HTTPS and no saved state', () => {
    expect(caddyfile).toContain(':{$WEB_PORT:8080} {')
    expect(caddyfile).toMatch(/^\s*admin off$/m)
    expect(caddyfile).toMatch(/^\s*auto_https off$/m)
    expect(caddyfile).toMatch(/^\s*persist_config off$/m)
    expect(caddyfile).toContain('root * {$WEB_ROOT:/srv}')
  })

  it('sends the same security headers as firebase.json’s pages, and drops the Server header (FR-004)', () => {
    expect(caddySecurityHeaders()).toEqual(firebasePageHeaders())
    expect(Object.keys(firebasePageHeaders())).toHaveLength(4)
    expect(caddyfile).toContain('-Server')
  })

  it('sends them on error answers too (handle_errors starts with fresh headers)', () => {
    expect(caddyfile.slice(at('handle_errors {'))).toContain('import security_headers')
    expect(caddyfile.slice(at(':{$WEB_PORT:8080} {'), at('handle /healthz'))).toContain('import security_headers')
  })

  it('answers /healthz and refuses /api before any file lookup (FR-005, FR-006)', () => {
    expect(caddyfile).toContain('@api path /api /api/*')
    const api = at('handle @api {')
    const health = at('handle /healthz {')
    for (const later of ['handle /assets/* {', 'try_files {path} /index.html']) {
      expect(api).toBeLessThan(at(later))
      expect(health).toBeLessThan(at(later))
    }
    expect(caddyfile.slice(api, at('handle /assets/* {'))).toContain('respond "Not found" 404')
  })

  it('caches only existing assets as immutable, and falls back to index.html outside /assets (FR-002, FR-003)', () => {
    const assets = caddyfile.slice(at('handle /assets/* {'), at('# Everything else'))
    expect(assets).toContain('@file file')
    expect(assets).toContain('header @file Cache-Control "public, max-age=31536000, immutable"')
    expect(assets).not.toContain('try_files')
    const rest = caddyfile.slice(at('# Everything else'), at('handle_errors {'))
    expect(rest).toContain('header Cache-Control no-cache')
    expect(rest).toContain('try_files {path} /index.html')
  })
})

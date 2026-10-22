import { existsSync, readFileSync } from 'node:fs'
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
    expect(caddyfile).toMatch(/^:8080 \{$/m)
    expect(caddyfile).toMatch(/^\s*admin off$/m)
    expect(caddyfile).toMatch(/^\s*auto_https off$/m)
    expect(caddyfile).toMatch(/^\s*persist_config off$/m)
    expect(caddyfile).toMatch(/^\troot \* \/srv$/m)
  })

  it('answers errors with no-store, compresses, and answers /healthz inline without a file (T010)', () => {
    const errors = caddyfile.slice(at('handle_errors {'))
    expect(errors).toContain('header Cache-Control no-store')
    expect(caddyfile).toMatch(/^\tencode zstd gzip$/m)
    const health = caddyfile.slice(at('handle /healthz {'), at('@api path'))
    expect(health).toContain('respond "ok" 200')
    expect(health).not.toMatch(/file_server|try_files|rewrite/)
  })

  it('stops within the 10 s SIGTERM budget: a 5 s grace period in the global options (T008)', () => {
    const globals = caddyfile.slice(0, at('(security_headers)'))
    expect(globals).toMatch(/^\tgrace_period 5s$/m)
  })

  it('needs no runtime settings: no environment placeholders (FR-007, T005)', () => {
    expect(caddyfile).not.toContain('{$')
  })

  it('is checked against a running container only; the check never starts a process (T005)', () => {
    const check = read('scripts/web-image/check-server.mjs')
    expect(check).not.toMatch(/child_process|spawn|exec\(/)
    expect(check).toContain("option('--url')")
  })

  it('sends the same security headers as firebase.json’s pages, and drops the Server header (FR-004)', () => {
    expect(caddySecurityHeaders()).toEqual(firebasePageHeaders())
    expect(Object.keys(firebasePageHeaders())).toHaveLength(4)
    expect(caddyfile).toContain('-Server')
  })

  it('sends them on error answers too (handle_errors starts with fresh headers)', () => {
    expect(caddyfile.slice(at('handle_errors {'))).toContain('import security_headers')
    expect(caddyfile.slice(at(':8080 {'), at('handle /healthz'))).toContain('import security_headers')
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

describe('web image build (spec 012, Dockerfile and .dockerignore)', () => {
  const dockerfile = existsSync(join(root, 'Dockerfile')) ? read('Dockerfile') : ''
  const ignore = existsSync(join(root, '.dockerignore')) ? read('.dockerignore') : ''
  const froms = [...dockerfile.matchAll(/^FROM\s+(\S+)/gm)].map((m) => m[1] ?? '')

  it('pins both base images by digest (FR-008)', () => {
    expect(froms).toHaveLength(2)
    for (const image of froms) expect(image).toMatch(/^[a-z0-9./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/)
  })

  it('builds with the Node version CI uses, within the engines range', () => {
    // GitHub Actions sets up this Node in every job (specs/014-env-pipeline, T005).
    const ci = read('.github/workflows/ci.yml').match(/^\s+NODE_VERSION: '(\d+\.\d+\.\d+)'/m)?.[1]
    expect(ci).toBeDefined()
    expect(froms[0]?.startsWith(`node:${String(ci)}-alpine@`)).toBe(true)
    const engines: unknown = JSON.parse(read('package.json'))
    expect(JSON.stringify(engines)).toContain('"node":">=22.18"')
  })

  it('builds from the lockfile in the settings mode of a build argument, cms-test by default (FR-007)', () => {
    expect(dockerfile).toMatch(/^ARG BUILD_MODE=cms-test$/m)
    expect(dockerfile).toMatch(/^RUN npm ci\b/m)
    expect(dockerfile).toContain('npm run build -- --mode "${BUILD_MODE}"')
    expect(dockerfile).not.toMatch(/^(ENV|ARG) VITE_/m)
  })

  it('serves with Caddy as a non-root user on :8080, with a health check and no writable state outside /tmp (FR-001)', () => {
    expect(froms[1]).toMatch(/^caddy:2\.\d+\.\d+-alpine@/)
    expect(dockerfile).toMatch(/^USER 10001:10001$/m)
    // The official image gives caddy cap_net_bind_service=+ep; with cap_drop: [ALL] it then can't start as 10001 (T009).
    const setcap = dockerfile.search(/^RUN setcap -r \/usr\/bin\/caddy$/m)
    expect(setcap).toBeGreaterThan(-1)
    expect(setcap).toBeLessThan(dockerfile.search(/^USER /m))
    expect(dockerfile).toMatch(/^EXPOSE 8080$/m)
    // Instructions may continue over lines ending in a backslash.
    const joined = dockerfile.replace(/\\\r?\n\s*/g, ' ')
    expect(joined).toMatch(/^HEALTHCHECK .*CMD wget -q -O \/dev\/null http:\/\/127\.0\.0\.1:8080\/healthz/m)
    expect(dockerfile).toContain('XDG_CONFIG_HOME=/tmp')
    expect(dockerfile).toContain('XDG_DATA_HOME=/tmp')
    expect(dockerfile).toContain('COPY docker/web/Caddyfile /etc/caddy/Caddyfile')
    // The server runs the config the image copies (T010).
    expect(dockerfile).toMatch(/^CMD \["caddy", "run", "--config", "\/etc\/caddy\/Caddyfile", "--adapter", "caddyfile"\]$/m)
    expect(dockerfile).toMatch(/COPY --from=build \/app\/dist \/srv/)
  })

  it('sends only what the build needs: an allowlist without local overrides, node_modules or dist (FR-008)', () => {
    const lines = ignore.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'))
    expect(lines[0]).toBe('*')
    for (const needed of ['!package.json', '!package-lock.json', '!index.html', '!public/', '!src/', '!vite.config.ts', '!tsconfig*.json', '!.env.cms-*', '!docker/web/Caddyfile']) {
      expect(lines).toContain(needed)
    }
    expect(lines).toContain('.env.*.local')
    expect(lines.indexOf('.env.*.local')).toBeGreaterThan(lines.indexOf('!.env.cms-*'))
    for (const leak of ['!node_modules', '!dist', '!.env.local', '!.env']) expect(lines).not.toContain(leak)
  })

  describe('evaluated as Docker does: the last matching pattern wins (T007)', () => {
    const lines = ignore.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'))

    /** A .dockerignore pattern as a regex over a context path: `**` any depth, `*` within a segment, a match covers the subtree. */
    const toRegex = (pattern: string) => {
      const body = pattern
        .replace(/^\/+|\/+$/g, '')
        .split('')
        .map((ch, i, all) => {
          if (ch === '*') return all[i + 1] === '*' ? '' : all[i - 1] === '*' ? '.*' : '[^/]*'
          if (ch === '?') return '[^/]'
          return ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')
        })
        .join('')
      return new RegExp(`^${body}(/.*)?$`)
    }
    const rules = lines.map((line) => ({ exclude: !line.startsWith('!'), regex: toRegex(line.replace(/^!/, '')) }))
    const sent = (path: string) => rules.reduce((included, rule) => (rule.regex.test(path) ? !rule.exclude : included), true)

    it('re-includes exactly the build’s files, nothing broader', () => {
      expect(lines.filter((l) => l.startsWith('!'))).toEqual([
        '!package.json',
        '!package-lock.json',
        '!index.html',
        '!public/',
        '!src/',
        '!vite.config.ts',
        '!tsconfig*.json',
        '!.env.cms-*',
        '!docker/web/Caddyfile',
      ])
    })

    it.each([
      '.env',
      '.env.local',
      '.env.cms-test.local',
      '.env.cms-prod.local',
      'node_modules/react/index.js',
      'dist/index.html',
      '.git/HEAD',
      'coverage/lcov.info',
      'specs/012-web-image/spec.md',
      'scripts/ci/lib.sh',
      'firebase.json',
    ])('never sends %s', (path) => {
      expect(sent(path)).toBe(false)
    })

    it.each([
      'package.json',
      'package-lock.json',
      'index.html',
      'public/favicon.svg',
      'src/main.tsx',
      'src/build/prefetchManifest.ts',
      'vite.config.ts',
      'tsconfig.app.json',
      '.env.cms-test',
      '.env.cms-prod',
      'docker/web/Caddyfile',
    ])('sends %s', (path) => {
      expect(sent(path)).toBe(true)
    })

    it('would catch a broad re-include such as !** or !.env* (the evaluator itself)', () => {
      const broad = (extra: string) => {
        const all = [...rules, { exclude: false, regex: toRegex(extra) }]
        return (path: string) => all.reduce((included, rule) => (rule.regex.test(path) ? !rule.exclude : included), true)
      }
      expect(broad('**')('node_modules/react/index.js')).toBe(true)
      expect(broad('.env*')('.env.local')).toBe(true)
      expect(broad('node_modules/')('node_modules/react/index.js')).toBe(true)
    })
  })
})

describe('web image files keep LF endings on every checkout (spec 012, T006)', () => {
  it.each(['Dockerfile', '.dockerignore', 'docker/**'])('.gitattributes pins %s to LF', (pattern) => {
    expect(read('.gitattributes')).toMatch(new RegExp(`^${pattern.replaceAll('.', '[.]').replaceAll('*', '[*]')}[ \\t]+text eol=lf\\r?$`, 'm'))
  })
})

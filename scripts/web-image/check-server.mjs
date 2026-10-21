// Behaviour check of the web image's server config (spec 012, US1), against the real Caddy binary or a running container.
//
//   node scripts/web-image/check-server.mjs --caddy <path to caddy binary>   builds a fixture site, runs
//        docker/web/Caddyfile with it on a free port, checks every behaviour, stops Caddy
//        add --root <dir> to serve a real build instead of the fixture (e.g. --root dist after npm run build)
//   node scripts/web-image/check-server.mjs --url http://localhost:8080      checks a running container (the real
//        build: an existing asset is read from its index.html)
//
// Exits 1 on any failed check. Not part of `npm run verify`: it needs the binary or a container.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const CADDYFILE = resolve('docker/web/Caddyfile')
const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}
const IMMUTABLE = 'public, max-age=31536000, immutable'

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  return i === -1 ? null : (args[i + 1] ?? null)
}

const freePort = () =>
  new Promise((done, fail) => {
    const server = createServer()
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => done(port))
    })
  })

/** A built site's shape: index.html referencing a hashed entry, the asset, and a public file. */
function fixtureSite() {
  const root = mkdtempSync(join(tmpdir(), 'web-image-site-'))
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'index.html'), '<!doctype html><html><head><script type="module" src="/assets/index-Ab12Cd34.js"></script></head><body><div id="root"></div></body></html>\n')
  writeFileSync(join(root, 'assets', 'index-Ab12Cd34.js'), 'console.log("app")\n'.repeat(200))
  writeFileSync(join(root, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n')
  return root
}

async function startCaddy(binary, siteRoot) {
  const valid = spawnSync(binary, ['validate', '--config', CADDYFILE, '--adapter', 'caddyfile'], {
    encoding: 'utf8',
    env: { ...process.env, WEB_ROOT: tmpdir() },
  })
  if (valid.status !== 0) throw new Error(`caddy validate failed:\n${valid.stdout}${valid.stderr}`)
  const root = siteRoot ? resolve(siteRoot) : fixtureSite()
  const port = await freePort()
  const state = mkdtempSync(join(tmpdir(), 'web-image-state-'))
  const child = spawn(binary, ['run', '--config', CADDYFILE, '--adapter', 'caddyfile'], {
    env: { ...process.env, WEB_ROOT: root, WEB_PORT: String(port), XDG_CONFIG_HOME: state, XDG_DATA_HOME: state },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let log = ''
  child.stderr.on('data', (chunk) => (log += chunk))
  const base = `http://127.0.0.1:${port}`
  for (let i = 0; i < 100; i += 1) {
    try {
      await fetch(`${base}/healthz`)
      return { base, stop: () => (child.kill(), siteRoot || rmSync(root, { recursive: true, force: true })) }
    } catch {
      if (child.exitCode !== null) throw new Error(`caddy exited:\n${log}`)
      await new Promise((r) => setTimeout(r, 100))
    }
  }
  child.kill()
  throw new Error(`caddy did not start:\n${log}`)
}

const results = []
function check(name, ok, detail = '') {
  results.push(ok)
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : `: ${detail}`}`)
}

const get = (base, path) => fetch(`${base}${path}`, { redirect: 'manual', headers: { 'Accept-Encoding': 'identity' } })

function securityOk(response) {
  const wrong = Object.entries(SECURITY).filter(([k, v]) => response.headers.get(k) !== v)
  return { ok: wrong.length === 0, detail: wrong.map(([k]) => `${k}=${response.headers.get(k)}`).join(', ') }
}

async function run(base) {
  const index = await (await get(base, '/')).text()
  const asset = index.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
  if (!asset) throw new Error('no /assets/*.js entry in index.html')

  for (const path of ['/', '/languages', '/apps/a1/contents/c1/', '/apiary']) {
    const r = await get(base, path)
    const body = await r.text()
    check(`${path} → 200 index.html, no-cache (US1-1)`, r.status === 200 && body === index && r.headers.get('cache-control') === 'no-cache', `${r.status} ${r.headers.get('cache-control')}`)
    const sec = securityOk(r)
    check(`${path} carries the security headers (FR-004)`, sec.ok, sec.detail)
  }

  const a = await get(base, asset)
  await a.arrayBuffer()
  check(`${asset} → 200, immutable (US1-2)`, a.status === 200 && a.headers.get('cache-control') === IMMUTABLE, `${a.status} ${a.headers.get('cache-control')}`)
  check(`${asset} carries the security headers`, securityOk(a).ok, securityOk(a).detail)

  for (const path of ['/assets/missing-00000000.js', '/assets/', '/assets/nested/missing.css']) {
    const r = await get(base, path)
    const body = await r.text()
    const cache = r.headers.get('cache-control') ?? ''
    check(`${path} → 404, never index.html, not immutable (US1-3)`, r.status === 404 && body !== index && !cache.includes('immutable'), `${r.status} ${cache}`)
    check(`${path} 404 carries the security headers`, securityOk(r).ok, securityOk(r).detail)
  }

  for (const path of ['/api', '/api/', '/api/me', '/api/previews/tok/?cr_lang=sw']) {
    const r = await get(base, path)
    const body = await r.text()
    check(`${path} → 404 no-store, never the app (US1-4)`, r.status === 404 && body !== index && r.headers.get('cache-control') === 'no-store', `${r.status} ${r.headers.get('cache-control')}`)
  }

  const h = await get(base, '/healthz')
  const hb = await h.text()
  check('/healthz → 200 no-store (US1-5)', h.status === 200 && hb.trim() === 'ok' && h.headers.get('cache-control') === 'no-store', `${h.status} ${h.headers.get('cache-control')}`)
  check('/healthz carries the security headers', securityOk(h).ok, securityOk(h).detail)

  const f = await get(base, '/favicon.svg')
  await f.text()
  check('/favicon.svg → 200 no-cache (US1-6)', f.status === 200 && f.headers.get('cache-control') === 'no-cache', `${f.status} ${f.headers.get('cache-control')}`)

  const z = await fetch(`${base}${asset}`, { headers: { 'Accept-Encoding': 'gzip' } })
  await z.arrayBuffer()
  check(`${asset} is compressed on request`, z.headers.get('content-encoding') === 'gzip' || z.headers.get('content-encoding') === 'zstd', String(z.headers.get('content-encoding')))

  const s = await get(base, '/')
  await s.text()
  check('no Server header', s.headers.get('server') === null, String(s.headers.get('server')))
}

const caddy = option('--caddy')
const url = option('--url')
if (!caddy && !url) {
  console.error('usage: check-server.mjs --caddy <binary> | --url <base URL>')
  process.exit(2)
}
let stop = () => undefined
try {
  let base = url?.replace(/\/+$/, '')
  if (caddy) ({ base, stop } = await startCaddy(caddy, option('--root')))
  await run(base)
} catch (error) {
  console.error(String(error instanceof Error ? error.message : error))
  results.push(false)
} finally {
  stop()
}
const failed = results.filter((ok) => !ok).length
console.log(`${results.length} checks, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)

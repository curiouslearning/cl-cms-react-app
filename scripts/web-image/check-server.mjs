// Behaviour check of the web image's server (spec 012, US1) against a RUNNING container, e.g. in Docker:
//
//   docker run -d --rm --name cl-cms-web --read-only --tmpfs /tmp --cap-drop ALL -p 127.0.0.1:5714:8080 cl-cms-web
//   node scripts/web-image/check-server.mjs --url http://127.0.0.1:5714
//
// It only sends HTTP requests: it never starts a server or any other process (T005). An existing asset is read from the
// served index.html. Exits 1 on any failed check. Not part of `npm run verify`: it needs a running container.

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
}
const IMMUTABLE = 'public, max-age=31536000, immutable'

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  return i === -1 ? null : (args[i + 1] ?? null)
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

const url = option('--url')
if (!url) {
  console.error('usage: check-server.mjs --url <base URL of a running web container>')
  process.exit(2)
}
try {
  await run(url.replace(/\/+$/, ''))
} catch (error) {
  console.error(String(error instanceof Error ? error.message : error))
  results.push(false)
}
const failed = results.filter((ok) => !ok).length
console.log(`${results.length} checks, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)

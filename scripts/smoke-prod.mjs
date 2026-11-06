// Production smoke check (optional, not a `verify` gate; spec 004 T048). Builds the app in mock mode, serves it with
// `vite preview`, and drives the system browser (Microsoft Edge, else Google Chrome) through playwright-core:
// `/sign-in` must render its heading, signing in must load the signed-in shell and the Languages section, the shell
// must add prefetch hints while idle, and the page must report no uncaught errors. It catches what jsdom can't: a
// production bundle that fails at run time (a chunk cycle once crashed on first render with every gate green, T040).
// Usage: npm run smoke:prod. Needs Edge or Chrome installed; downloads no browser.
import { spawn, spawnSync } from 'node:child_process'
import { join } from 'node:path'

import { chromium } from 'playwright-core'

const PORT = 4179
const BASE = `http://localhost:${String(PORT)}`
const vite = join('node_modules', 'vite', 'bin', 'vite.js')
// Mock mode, whatever .env.local says: the check needs no API. Variables in the environment win over .env files.
const env = { ...process.env, VITE_API_MODE: 'mock', NO_COLOR: '1' }

const build = spawnSync(process.execPath, [vite, 'build'], { encoding: 'utf8', env })
if (build.status !== 0) {
  console.error(build.stdout, build.stderr)
  process.exit(1)
}

const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], { env, stdio: 'ignore' })

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`vite preview did not start on ${BASE}`)
}

async function launch() {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: true })
    } catch {
      // try the next installed browser
    }
  }
  throw new Error('Neither Microsoft Edge nor Google Chrome could be launched')
}

let failed = false
/** Uncaught page errors and console errors, printed on every failure so the real cause shows (QA, T056). */
const pageErrors = []
const consoleErrors = []
try {
  await waitForServer()
  const browser = await launch()
  const page = await browser.newPage()
  page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  await page.goto(`${BASE}/sign-in`)
  await page.getByRole('heading', { level: 1, name: 'Curious Learning · Content Management' }).waitFor({ timeout: 15_000 })
  console.log('✓ /sign-in renders its heading')

  await page.getByRole('button', { name: 'Sign in as admin' }).click()
  await page.getByRole('heading', { level: 1, name: 'Languages' }).waitFor({ timeout: 15_000 })
  await page.getByRole('navigation', { name: 'Sections' }).waitFor()
  console.log('✓ signing in loads the signed-in shell and the Languages section')

  await page.waitForFunction(() => document.querySelectorAll('link[rel="prefetch"]').length > 0, null, { timeout: 15_000 })
  console.log('✓ the shell hints likely-next code with <link rel="prefetch"> while idle')

  if (pageErrors.length > 0) throw new Error('uncaught errors in the page')
  console.log('✓ no uncaught errors')
  await browser.close()
} catch (error) {
  failed = true
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`)
  for (const message of pageErrors) console.error(`  page error: ${message}`)
  for (const message of consoleErrors) console.error(`  console error: ${message}`)
  if (pageErrors.length === 0 && consoleErrors.length === 0) console.error('  (no page or console errors were reported)')
} finally {
  server.kill()
}
process.exit(failed ? 1 : 0)

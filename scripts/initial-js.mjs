// Measures the start-up bundle budget (constitution Principle VII; spec 004 T026/T028/T036): initial JS is the entry
// chunk plus every chunk it imports statically, transitively. Sizes are the gzip sizes Vite's build report prints
// (Rolldown computes them; Node's zlib gives slightly smaller numbers, so they are read from the report rather than
// recomputed). Lazily imported chunks (sections, sign-in, delivery banner, dialogs, the API client) are not counted.
// Usage: node scripts/initial-js.mjs [budgetKb]. Runs `vite build`, then exits 1 when initial JS is over the budget.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const budget = Number(process.argv[2] ?? 150)
const dist = 'dist'
const assets = join(dist, 'assets')

const build = spawnSync(process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), 'build'], {
  encoding: 'utf8',
  // Plain text, so the report lines can be read as they are.
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
})
const report = `${build.stdout}\n${build.stderr}`
if (build.status !== 0) {
  console.error(report)
  process.exit(build.status ?? 1)
}

/** gzip kB per asset, as Vite printed it: `dist/assets/<file>  125.70 kB │ gzip: 41.31 kB`. */
const gzip = new Map()
for (const match of report.matchAll(/dist\/assets\/(\S+\.js)\s+[\d.]+ kB\s+│\s+gzip:\s+([\d.]+) kB/g)) {
  gzip.set(match[1], Number(match[2]))
}

const entry = readFileSync(join(dist, 'index.html'), 'utf8').match(/src="\/assets\/([^"]+\.js)"/)?.[1]
if (!entry) throw new Error(`No entry script in ${dist}/index.html`)

const seen = new Set()
const pending = [entry]
while (pending.length > 0) {
  const file = pending.pop()
  if (seen.has(file)) continue
  seen.add(file)
  // Vite's preload map lists lazy chunks too; drop it so only real static imports remain.
  const code = readFileSync(join(assets, file), 'utf8').replace(/const __vite__mapDeps=[^\n]*?=>i\.m\)?;?/, '')
  for (const match of code.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) pending.push(match[1])
}

let total = 0
for (const file of [...seen].sort()) {
  const size = gzip.get(file)
  if (size === undefined) throw new Error(`Vite's report has no gzip size for ${file}`)
  total += size
  console.log(`${size.toFixed(2).padStart(8)} kB  ${file}`)
}
console.log(`${total.toFixed(2).padStart(8)} kB  initial JS, Vite's gzip sizes (budget ${budget} kB)`)
if (total > budget) {
  console.error(`Initial JS is ${(total - budget).toFixed(2)} kB over the budget.`)
  process.exit(1)
}

// Measures the start-up bundle budget (constitution Principle VII; spec 004 T026/T028): initial JS is the entry chunk
// plus every chunk it imports statically, transitively, gzip-sized like Vite's build report. Lazily imported chunks
// (sections, sign-in, delivery banner, the API client) are not counted. Run after `npm run build`.
// Usage: node scripts/initial-js.mjs [distDir] [budgetKb]; exits 1 when initial JS is over the budget.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = process.argv[2] ?? 'dist'
const budget = Number(process.argv[3] ?? 150)
const assets = join(dist, 'assets')

const entry = readFileSync(join(dist, 'index.html'), 'utf8').match(/src="\/assets\/([^"]+\.js)"/)?.[1]
if (!entry) throw new Error(`No entry script in ${dist}/index.html; run npm run build first`)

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
  const size = gzipSync(readFileSync(join(assets, file))).length / 1000
  total += size
  console.log(`${size.toFixed(2).padStart(8)} kB  ${file}`)
}
console.log(`${total.toFixed(2).padStart(8)} kB  initial JS (budget ${budget} kB gzip)`)
if (total > budget) {
  console.error(`Initial JS is ${(total - budget).toFixed(2)} kB over the budget.`)
  process.exit(1)
}

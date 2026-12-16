// Gate 5 of `npm run verify` (constitution Principles IV and VII; spec 004 T026/T028/T036/T046). Runs `vite build`,
// then checks the built output:
// 1. The chunk graph is sound (src/build/chunkGraph.ts): no import cycle between chunks, and no chunk statically
//    imports a lazily loaded one. A chunk cycle once crashed the production build on first render while every other
//    gate passed (T040).
// 2. Initial JS (the entry chunk plus every chunk it imports statically) is within the budget, in the gzip sizes
//    Vite's build report prints (Rolldown computes them; Node's zlib reads slightly lower, so they are not
//    recomputed).
// 3. No stylesheet carries a font file inlined as base64 (spec 112).
// Usage: node scripts/initial-js.mjs [budgetKb]. Exits 1 on any problem. Node runs the TypeScript checker directly
// (type stripping, Node 22.18+).
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { chunkGraphProblems, parseChunk } from '../src/build/chunkGraph.ts'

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

const chunks = new Map(
  readdirSync(assets)
    .filter((file) => file.endsWith('.js'))
    .map((file) => [file, parseChunk(file, readFileSync(join(assets, file), 'utf8'))]),
)

const problems = chunkGraphProblems([...chunks.values()])
if (problems.length > 0) {
  for (const problem of problems) console.error(`Chunk graph: ${problem}`)
  process.exit(1)
}
console.log(`Chunk graph: ${String(chunks.size)} chunks, no cycles, lazy chunks only loaded lazily.`)

// No font file inlined as base64 into a stylesheet (spec 112): it would block the first paint (src/build/inlineAsset.ts).
const inlinedFonts = readdirSync(assets).filter(
  (file) => file.endsWith('.css') && /url\(\s*["']?data:(font\/|application\/(x-)?font)/.test(readFileSync(join(assets, file), 'utf8')),
)
if (inlinedFonts.length > 0) {
  console.error(`Font files inlined as base64 in: ${inlinedFonts.join(', ')}`)
  process.exit(1)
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
  pending.push(...(chunks.get(file)?.staticImports ?? []))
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

/**
 * Checks on the chunk graph of the production build (spec 004, T046), run by `npm run size` (gate 5) over `dist/`.
 * Written as plain, erasable TypeScript with no imports, so Node runs it directly (type stripping) and Jest tests it.
 *
 * - No import cycle between chunks: Rolldown's chunk groups once produced one (T040) and the build crashed on first
 *   render, though every test and gate passed.
 * - A lazily loaded chunk (the target of a dynamic `import()`) is never imported statically by another chunk;
 *   otherwise it loads eagerly with its importer (T040's `mui-forms` pulled in the manifests and tokens chunks).
 */

export interface BuiltChunk {
  readonly file: string
  readonly staticImports: readonly string[]
  readonly dynamicImports: readonly string[]
}

/** The chunk-to-chunk imports in a minified chunk. Vite's preload list (`__vite__mapDeps`) is not an import. */
export function parseChunk(file: string, code: string): BuiltChunk {
  const body = code.replace(/const __vite__mapDeps=[^\n]*?=>i\.m\)?;?|const __vite__mapDeps=\([^;]*?\)=>i\.map\(i=>d\[i\]\);?/, '')
  // Rolldown writes static specifiers in double quotes and dynamic ones in backticks; accept any quote.
  const staticImports = [...body.matchAll(/(?:from|import)\s*["'`]\.\/([^"'`]+\.js)["'`]/g)].map((m) => m[1] ?? '')
  const dynamicImports = [...body.matchAll(/import\(\s*["'`]\.\/([^"'`]+\.js)["'`]\s*\)/g)].map((m) => m[1] ?? '')
  return { file, staticImports: [...new Set(staticImports)], dynamicImports: [...new Set(dynamicImports)] }
}

function findCycle(chunks: readonly BuiltChunk[]): string[] | null {
  const edges = new Map(chunks.map((c) => [c.file, c.staticImports]))
  const state = new Map<string, 'visiting' | 'done'>()
  const path: string[] = []
  const visit = (file: string): string[] | null => {
    if (state.get(file) === 'done') return null
    if (state.get(file) === 'visiting') return [...path.slice(path.indexOf(file)), file]
    state.set(file, 'visiting')
    path.push(file)
    for (const next of edges.get(file) ?? []) {
      const cycle = visit(next)
      if (cycle) return cycle
    }
    path.pop()
    state.set(file, 'done')
    return null
  }
  for (const file of [...edges.keys()].sort()) {
    const cycle = visit(file)
    if (cycle) return cycle
  }
  return null
}

/** Everything wrong with the graph, as messages; empty when it is sound. */
export function chunkGraphProblems(chunks: readonly BuiltChunk[]): string[] {
  const problems: string[] = []
  const cycle = findCycle(chunks)
  if (cycle) problems.push(`import cycle between chunks: ${cycle.join(' -> ')}`)
  const lazy = new Set(chunks.flatMap((c) => c.dynamicImports))
  for (const c of chunks) {
    for (const target of c.staticImports) {
      if (lazy.has(target)) problems.push(`${c.file} statically imports the lazily loaded chunk ${target}`)
    }
  }
  return problems
}

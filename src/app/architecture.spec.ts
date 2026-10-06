import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Constitution Principle II: a feature's public API is its `index.ts`; nothing else may import another feature's
 * internals, whether with `import … from`, `export … from` or a dynamic `import()` (spec 004, T051: two lazy loaders
 * reached into `@/features/auth/components/…` and `@/features/publish/components/…` unnoticed).
 */
const root = process.cwd()

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(entry.name) && !/\.spec\.tsx?$/.test(entry.name) ? [relative(root, path).replaceAll('\\', '/')] : []
  })
}

/** Every module specifier in the source: static imports, re-exports and dynamic imports. */
function specifiers(source: string): string[] {
  const found = [
    ...source.matchAll(/\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"`]([^'"`]+)['"`]/g),
    ...source.matchAll(/\bimport\s*['"`]([^'"`]+)['"`]/g),
    ...source.matchAll(/\bimport\(\s*['"`]([^'"`]+)['"`]\s*\)/g),
  ]
  return found.map((m) => m[1] ?? '')
}

/** The feature a file belongs to, if any (`src/features/<name>/…`). */
const featureOf = (file: string) => /^src\/features\/([^/]+)\//.exec(file)?.[1] ?? null

const FILES = sourceFiles(join(root, 'src'))

describe('feature boundaries (constitution II, T051)', () => {
  it('finds the specifiers of every kind of import', () => {
    expect(
      specifiers(`import { a } from '@/x'\nexport { b } from './y'\nimport './z'\nconst c = () => import('@/features/q/components/W')`),
    ).toEqual(['@/x', './y', './z', '@/features/q/components/W'])
  })

  it.each(FILES)('%s imports other features only through their index', (file) => {
    const own = featureOf(file)
    const deep = specifiers(readFileSync(join(root, file), 'utf8')).filter((spec) => {
      const target = /^@\/features\/([^/]+)\/./.exec(spec)?.[1]
      return target !== undefined && target !== own
    })
    expect(deep).toEqual([])
  })
})

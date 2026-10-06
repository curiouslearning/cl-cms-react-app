import { readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative } from 'node:path'

/**
 * Constitution Principle II: a feature's public API is its `index.ts`; nothing else may import another feature's
 * internals, whether with `import … from`, `export … from` or a dynamic `import()`, through the `@/` alias or a
 * relative path (spec 004, T051, T055).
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

/** The project path a specifier points to (`src/...`), or null for a package. */
function target(file: string, spec: string): string | null {
  if (spec.startsWith('@/')) return `src/${spec.slice(2)}`
  if (spec.startsWith('.')) return posix.normalize(posix.join(posix.dirname(file), spec))
  return null
}

/** The feature a project path belongs to (`src/features/<name>/…`), if any. */
const featureOf = (path: string) => /^src\/features\/([^/]+)(?:\/|$)/.exec(path)?.[1] ?? null

/** Whether `spec` in `file` reaches into another feature past its index. */
function isDeepFeatureImport(file: string, spec: string): boolean {
  const path = target(file, spec)
  if (path === null) return false
  const feature = featureOf(path)
  if (feature === null || feature === featureOf(file)) return false
  return !new RegExp(`^src/features/${feature}(?:/index(?:\\.tsx?)?)?$`).test(path)
}

const FILES = sourceFiles(join(root, 'src'))

describe('feature boundaries (constitution II, T051, T055)', () => {
  it('finds the specifiers of every kind of import', () => {
    expect(
      specifiers(`import { a } from '@/x'\nexport { b } from './y'\nimport './z'\nconst c = () => import('@/features/q/components/W')`),
    ).toEqual(['@/x', './y', './z', '@/features/q/components/W'])
  })

  it.each([
    // Deep imports into another feature: forbidden.
    ['src/app/pages/lazyPages.ts', '@/features/auth/components/RequireRole', true],
    ['src/features/upload/components/UploadCards.tsx', '../../auth/model/outage', true],
    ['src/features/upload/model/rules.ts', '../../auth/components/guards', true],
    ['src/app/routes.tsx', '../features/auth/model/outage', true],
    ['src/app/pages/lazyPages.ts', '../../features/publish/components/PublishPage', true],
    ['src/shared/ui/x.tsx', '../../features/auth/index.ts', false],
    // Through the index, inside the same feature, or outside features: allowed.
    ['src/app/routes.tsx', '@/features/auth', false],
    ['src/app/routes.tsx', '../features/auth', false],
    ['src/app/routes.tsx', '../features/auth/index', false],
    ['src/features/auth/components/guards.tsx', '../model/permissions', false],
    ['src/features/auth/components/guards.tsx', '@/features/auth/model/permissions', false],
    ['src/features/upload/components/UploadCards.tsx', '@/shared/ui/button', false],
    ['src/features/upload/components/UploadCards.tsx', 'react', false],
  ] as const)('%s importing %s is a deep feature import: %s', (file, spec, deep) => {
    expect(isDeepFeatureImport(file, spec)).toBe(deep)
  })

  it.each(FILES)('%s imports other features only through their index', (file) => {
    const deep = specifiers(readFileSync(join(root, file), 'utf8')).filter((spec) => isDeepFeatureImport(file, spec))
    expect(deep).toEqual([])
  })
})

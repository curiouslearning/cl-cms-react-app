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

/** Whether `spec` in a `src/shared/` file reaches into `src/features/` or `src/app/` (constitution II, spec 076). */
function isSharedImportOfAppCode(file: string, spec: string): boolean {
  if (!file.startsWith('src/shared/')) return false
  const path = target(file, spec)
  return path !== null && /^src\/(?:features|app)(?:\/|$)/.test(path)
}

/** Whether `spec` in a feature's `model/` file is React, React DOM or React Router (constitution II, spec 076). */
function isModelImportOfReact(file: string, spec: string): boolean {
  if (!/^src\/features\/[^/]+\/model\//.test(file)) return false
  return /^(?:react|react-dom|react-router|react-router-dom)(?:\/|$)/.test(spec)
}

describe('layer rules (constitution II, spec 076)', () => {
  it.each([
    ['src/shared/ui/x.tsx', '@/features/auth', true],
    ['src/shared/ui/x.tsx', '../../features/auth/index.ts', true],
    ['src/shared/api/x.ts', '@/app/providers', true],
    ['src/shared/api/x.ts', '../../app/routes', true],
    ['src/shared/api/x.ts', '@/shared/ui/button', false],
    ['src/shared/api/x.ts', 'react', false],
    ['src/app/routes.tsx', '@/features/auth', false],
  ] as const)('%s importing %s breaks the shared/ rule: %s', (file, spec, breaks) => {
    expect(isSharedImportOfAppCode(file, spec)).toBe(breaks)
  })

  it.each([
    ['src/features/library/model/x.ts', 'react', true],
    ['src/features/library/model/x.ts', 'react-dom/client', true],
    ['src/features/library/model/x.ts', 'react-router', true],
    ['src/features/library/model/sub/x.ts', 'react-router-dom', true],
    ['src/features/library/model/x.ts', 'react-hook-form', false],
    ['src/features/library/model/x.ts', '@/shared/api', false],
    ['src/features/library/components/x.tsx', 'react', false],
  ] as const)('%s importing %s breaks the model/ rule: %s', (file, spec, breaks) => {
    expect(isModelImportOfReact(file, spec)).toBe(breaks)
  })

  const offenders = (rule: (file: string, spec: string) => boolean) =>
    FILES.flatMap((file) =>
      specifiers(readFileSync(join(root, file), 'utf8'))
        .filter((spec) => rule(file, spec))
        .map((spec) => `${file} → ${spec}`),
    )

  it('shared/ imports neither features/ nor app/', () => {
    expect(offenders(isSharedImportOfAppCode)).toEqual([])
  })

  it('model/ files import no React, React DOM or React Router (hooks live in components/)', () => {
    expect(offenders(isModelImportOfReact)).toEqual([])
  })
})

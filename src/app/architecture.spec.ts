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

/** `import('x')`, also with comments before the specifier (`import(/* chunk *\/ 'x')`). */
const DYNAMIC_IMPORT = /\bimport\(\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*['"`]([^'"`]+)['"`]\s*\)/g

/** Every module specifier in the source: static imports, re-exports and dynamic imports. */
function specifiers(source: string): string[] {
  const found = [
    ...source.matchAll(/\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"`]([^'"`]+)['"`]/g),
    ...source.matchAll(/\bimport\s*['"`]([^'"`]+)['"`]/g),
    ...source.matchAll(DYNAMIC_IMPORT),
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

  it('finds a dynamic import whose specifier follows a comment', () => {
    expect(specifiers(`const a = () => import(/* chunk */ '@/features/q/components/A')\nconst b = () => import(\n  // why\n  '@/features/q/components/B'\n)`)).toEqual([
      '@/features/q/components/A',
      '@/features/q/components/B',
    ])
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

/** A feature's `model/` file: plain TypeScript rules, no UI (constitution II, spec 076). */
const isModelFile = (file: string) => /^src\/features\/[^/]+\/model\//.test(file)

/**
 * Whether `spec` in a feature's `model/` file brings in UI: React, React DOM or React Router; MUI; the shared hooks;
 * the feature's own components; or a value (not a type) from the shared UI (constitution II, spec 076).
 */
function isModelImportOfUi(file: string, spec: string, typeOnly: boolean): boolean {
  if (!isModelFile(file)) return false
  if (/^(?:react|react-dom|react-router|react-router-dom)(?:\/|$)/.test(spec) || spec.startsWith('@mui/')) return true
  const path = target(file, spec)
  if (path === null) return false
  if (/^src\/shared\/hooks(?:\/|$)/.test(path)) return true
  if (/^src\/shared\/ui(?:\/|$)/.test(path)) return !typeOnly
  return path.startsWith(`src/features/${featureOf(file) ?? ''}/components`)
}

/** Every import and re-export of a module, and whether it brings types only (`import type`, `{ type A }`). */
function imports(source: string): { spec: string; typeOnly: boolean }[] {
  const found: { index: number; spec: string; typeOnly: boolean }[] = []
  for (const m of source.matchAll(/\b(?:import|export)\s+(type\s+)?([^'"`;]*?)\s*\bfrom\s*['"`]([^'"`]+)['"`]/g)) {
    const clause = (m[2] ?? '').trim()
    const inlineTypes = /^\{\s*type\s[^}]*\}$/.test(clause) && clause.slice(1, -1).split(',').every((part) => /^\s*(?:type\s|$)/.test(part))
    found.push({ index: m.index, spec: m[3] ?? '', typeOnly: m[1] !== undefined || inlineTypes })
  }
  for (const m of source.matchAll(/\bimport\s*['"`]([^'"`]+)['"`]/g)) found.push({ index: m.index, spec: m[1] ?? '', typeOnly: false })
  for (const m of source.matchAll(DYNAMIC_IMPORT)) found.push({ index: m.index, spec: m[1] ?? '', typeOnly: false })
  return found.sort((a, b) => a.index - b.index).map(({ spec, typeOnly }) => ({ spec, typeOnly }))
}

/** The `use…` names (hooks) a module exports, declared or listed. */
function exportedHooks(source: string): string[] {
  const hook = /^use[A-Z]/
  const declared = [...source.matchAll(/\bexport\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var)\s+([\w$]+)/g)].map((m) => m[1] ?? '')
  const listed = [...source.matchAll(/\bexport\s*\{([^}]*)\}/g)].flatMap((m) =>
    (m[1] ?? '').split(',').map((part) => part.trim().split(/\s+as\s+/).at(-1) ?? ''),
  )
  return [...declared, ...listed].filter((name) => hook.test(name))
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
    ['src/features/library/model/x.ts', 'react', 'value', true],
    ['src/features/library/model/x.ts', 'react-dom/client', 'value', true],
    ['src/features/library/model/x.ts', 'react-router', 'value', true],
    ['src/features/library/model/sub/x.ts', 'react-router-dom', 'value', true],
    ['src/features/library/model/x.ts', '@mui/material/Box', 'value', true],
    ['src/features/library/model/x.ts', '@mui/icons-material/Add', 'type', true],
    ['src/features/library/model/x.ts', '@/shared/hooks/useAsync', 'type', true],
    ['src/features/library/model/x.ts', '../../../shared/hooks/useAsync', 'value', true],
    ['src/features/library/model/x.ts', '@/shared/ui/status-chip', 'value', true],
    ['src/features/library/model/x.ts', '@/shared/ui/status-chip', 'type', false],
    ['src/features/library/model/x.ts', '../components/AssetTable', 'type', true],
    ['src/features/library/model/sub/x.ts', '../../components/AssetTable', 'value', true],
    ['src/features/library/model/x.ts', '@/features/library/components/AssetTable', 'value', true],
    ['src/features/library/model/x.ts', 'react-hook-form', 'value', false],
    ['src/features/library/model/x.ts', '@/shared/api', 'value', false],
    ['src/features/library/model/x.ts', './rules', 'value', false],
    ['src/features/library/components/x.tsx', 'react', 'value', false],
    ['src/features/library/components/x.tsx', '@mui/material/Box', 'value', false],
  ] as const)('%s importing %s (%s) breaks the model/ rule: %s', (file, spec, kind, breaks) => {
    expect(isModelImportOfUi(file, spec, kind === 'type')).toBe(breaks)
  })

  it('tells type-only imports and re-exports from the rest', () => {
    const source = [
      "import type { A } from 'type-only'",
      "import { type B, type C as D } from 'inline-types'",
      "import { E, type F } from 'mixed'",
      "import G from 'default'",
      "export type { H } from 'type-export'",
      "export { I } from 'value-export'",
      "import 'side-effect'",
      "const j = () => import('dynamic')",
    ].join('\n')
    expect(imports(source)).toEqual([
      { spec: 'type-only', typeOnly: true },
      { spec: 'inline-types', typeOnly: true },
      { spec: 'mixed', typeOnly: false },
      { spec: 'default', typeOnly: false },
      { spec: 'type-export', typeOnly: true },
      { spec: 'value-export', typeOnly: false },
      { spec: 'side-effect', typeOnly: false },
      { spec: 'dynamic', typeOnly: false },
    ])
  })

  it('finds the hooks a module exports', () => {
    const source = [
      'export function useOne() {}',
      'export const useTwo = () => 1',
      'export async function useThree() {}',
      'function useFour() {}',
      'export { useFour, other as useFive, useless }',
      'export const user = 1',
      'export function used() {}',
    ].join('\n')
    expect(exportedHooks(source)).toEqual(['useOne', 'useTwo', 'useThree', 'useFour', 'useFive'])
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

  it('the model/ scans below see the model/ files (a broken path match would pass them all)', () => {
    const models = FILES.filter(isModelFile)
    expect(models.length).toBeGreaterThan(20)
    expect(models).toContain('src/features/library/model/assetRules.ts')
  })

  it('model/ files import no UI: no React, React DOM, React Router, MUI, shared hooks, components, nor shared/ui values', () => {
    const found = FILES.flatMap((file) =>
      imports(readFileSync(join(root, file), 'utf8'))
        .filter(({ spec, typeOnly }) => isModelImportOfUi(file, spec, typeOnly))
        .map(({ spec }) => `${file} → ${spec}`),
    )
    expect(found).toEqual([])
  })

  it('model/ holds no .tsx file (JSX lives in components/)', () => {
    expect(FILES.filter((file) => isModelFile(file) && file.endsWith('.tsx'))).toEqual([])
  })

  it('model/ files export no hooks (`use…` names live in components/)', () => {
    const found = FILES.filter(isModelFile).flatMap((file) => exportedHooks(readFileSync(join(root, file), 'utf8')).map((name) => `${file} → ${name}`))
    expect(found).toEqual([])
  })
})

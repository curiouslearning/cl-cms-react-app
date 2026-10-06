import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'

/**
 * The start-up bundle budget (constitution Principle VII; spec 004 T027, T036). Starting at `src/main.tsx`, the test
 * follows every static import (not `import()`, not `import type`) through the app's own files — the code a first
 * visit downloads — and checks that none of it imports a screen-specific MUI component. Those stay in lazily loaded
 * chunks: the sections, the sign-in page, the delivery banner, the dialogs. The size itself is measured by
 * `npm run size` from Vite's build report.
 */
const root = process.cwd()
const src = join(root, 'src')

// Start-up may use only Box, Typography, Button, CssBaseline and the theme; the rest sits in the lazy `mui-*` chunks
// (src/app/chunkGroups.ts), and one static use pulls a whole group into the start-up set (T040).
const HEAVY = /@mui\/material\/(Alert|AppBar|Avatar|Link|IconButton|Dialog|Chip|Table|OutlinedInput|NativeSelect|Checkbox|Radio|Stack|Paper)\b|@mui\/icons-material/

/** Static import and re-export specifiers of a module; type-only imports and `import()` are left out. */
function staticImports(source: string): string[] {
  const specifiers: string[] = []
  for (const match of source.matchAll(/^\s*(?:import|export)\s+(type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm)) {
    if (!match[1] && match[2]) specifiers.push(match[2])
  }
  return specifiers
}

function resolveLocal(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? join(src, specifier.slice(2)) : specifier.startsWith('.') ? join(dirname(from), specifier) : null
  if (!base) return null
  const candidates = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((suffix) => normalize(base + suffix))
  return candidates.find((path) => /\.(ts|tsx)$/.test(path) && existsSync(path)) ?? null
}

function startupGraph(): Map<string, string> {
  const files = new Map<string, string>()
  const pending = [join(src, 'main.tsx')]
  while (pending.length > 0) {
    const file = pending.pop()
    if (!file || files.has(file)) continue
    const source = readFileSync(file, 'utf8')
    files.set(file, source)
    for (const specifier of staticImports(source)) {
      const next = resolveLocal(file, specifier)
      if (next) pending.push(next)
    }
  }
  return files
}

const graph = startupGraph()
const name = (file: string) => relative(root, file).replaceAll('\\', '/')
const STARTUP_FILES = [...graph.keys()].map(name).sort()

describe('start-up files stay within the bundle budget (spec 004, T027, T036)', () => {
  it('follows the real start-up import graph', () => {
    expect(STARTUP_FILES).toEqual(expect.arrayContaining(['src/main.tsx', 'src/app/App.tsx', 'src/app/routes.tsx', 'src/app/theme.ts', 'src/app/pages/RouteErrorPage.tsx']))
    // Lazy on purpose: these must not be reachable through static imports.
    for (const lazyFile of [
      'src/features/auth/components/SignInPage.tsx',
      'src/features/publish/components/DeliveryBanner.tsx',
      'src/features/publish/components/PublishPage.tsx',
      'src/shared/ui/confirm-dialog.tsx',
      'src/shared/ui/dialog.tsx',
      'src/shared/api/mock/createMockApi.ts',
      // The signed-in shell and what only it uses (T038): loaded after the session check.
      'src/app/layout/AppLayout.tsx',
      'src/app/layout/SideNav.tsx',
      'src/app/pages/NotFoundPage.tsx',
      'src/features/auth/components/RequireRole.tsx',
      'src/features/publish/components/DeliveryStatusProvider.tsx',
      'src/features/publish/model/deliveryModel.ts',
      'src/shared/ui/confirm.tsx',
      'src/shared/ui/toaster.tsx',
      'src/shared/ui/link.tsx',
      // Idle prefetching starts from the signed-in shell (T041).
      'src/app/prefetch.ts',
    ]) {
      expect(STARTUP_FILES).not.toContain(lazyFile)
    }
  })

  it.each(STARTUP_FILES)('%s uses React Router in declarative mode, without the data router (T039)', (file) => {
    // The data router (createBrowserRouter, RouterProvider, errorElement, useRouteError) is about 16.6 kB gzip more
    // than declarative routing; the app's error boundaries are its own (RouteErrorBoundary).
    expect(graph.get(join(root, file))).not.toMatch(/\b(createBrowserRouter|createMemoryRouter|RouterProvider|useRouteError|isRouteErrorResponse|errorElement)\b/)
  })

  it.each(STARTUP_FILES)('%s imports no screen-specific MUI component', (file) => {
    expect(graph.get(join(root, file))).not.toMatch(HEAVY)
  })
})

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Constitution V (v4.0.0): screens are styled with MUI and the theme only (spec 004). Every source file is checked for
 * leftovers of the former stack (Tailwind class strings, `cn()`, `lucide-react` icons, Radix primitives), and the
 * package manifest and project files for its dependencies and configuration.
 */
const root = process.cwd()
const self = 'src/app/styling.spec.ts'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(entry.name) ? [relative(root, path).replaceAll('\\', '/')] : []
  })
}

const FILES = sourceFiles(join(root, 'src')).filter((file) => file !== self)

const REMOVED_PACKAGES = [
  'tailwindcss',
  '@tailwindcss/vite',
  'tw-animate-css',
  'clsx',
  'tailwind-merge',
  'class-variance-authority',
  'lucide-react',
  'identity-obj-proxy',
]

describe('styling uses MUI only (spec 004)', () => {
  it('scans the whole source tree', () => {
    expect(FILES).toContain('src/app/App.tsx')
    expect(FILES.length).toBeGreaterThan(100)
  })

  it.each(FILES)('%s has no Tailwind classes, cn(), lucide icons or Radix', (file) => {
    const source = readFileSync(join(root, file), 'utf8')
    expect(source).not.toMatch(/className[=?:]/)
    expect(source).not.toMatch(/\bcn\(/)
    expect(source).not.toMatch(/lucide-react|@radix-ui\/|tailwind|class-variance-authority|['"]clsx['"]/)
  })

  it.each(FILES.filter((file) => file.endsWith('.tsx') && !file.endsWith('.spec.tsx')))(
    '%s passes MUI 9 color values to color props (T032)',
    (file) => {
      // MUI 9 components ignore a palette path such as color="text.secondary" (QA MUI-5): use the component's own
      // values (textSecondary, success, error) or sx={{ color: 'text.secondary' }}.
      const source = readFileSync(join(root, file), 'utf8')
      expect(source).not.toMatch(/\bcolor="[a-zA-Z]+\.[a-zA-Z]+"/)
      expect(source).not.toMatch(/\bcolor=\{[^}]*'[a-zA-Z]+\.[a-zA-Z]+'/)
    },
  )

  it.each(FILES.filter((file) => file !== 'src/app/theme.ts' && !/\.spec\.tsx?$/.test(file)))(
    '%s takes its colors from the theme, not hex literals (T037)',
    (file) => {
      expect(readFileSync(join(root, file), 'utf8')).not.toMatch(/['" ]#[0-9a-fA-F]{3,8}\b/)
    },
  )

  it('depends on none of the former styling packages', () => {
    const manifest: { dependencies: Record<string, string>; devDependencies: Record<string, string> } = JSON.parse(
      readFileSync(join(root, 'package.json'), 'utf8'),
    )
    const names = [...Object.keys(manifest.dependencies), ...Object.keys(manifest.devDependencies)]
    expect(names.filter((name) => REMOVED_PACKAGES.includes(name) || name.startsWith('@radix-ui/'))).toEqual([])
  })

  it.each(['components.json', 'src/index.css', 'src/shared/lib/utils.ts'])('%s is gone', (file) => {
    expect(existsSync(join(root, file))).toBe(false)
  })

  it('builds without the Tailwind plugin and tests without a CSS stub', () => {
    expect(readFileSync(join(root, 'vite.config.ts'), 'utf8')).not.toMatch(/tailwind/)
    expect(readFileSync(join(root, 'jest.config.js'), 'utf8')).not.toMatch(/identity-obj-proxy/)
  })
})

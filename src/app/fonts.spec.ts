import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { theme } from './theme'

/**
 * Fonts (spec 112): the Curious Learning faces, self-hosted. Jost for headings, Fira Sans for text and JetBrains Mono
 * for ids and codes come from the `@fontsource` packages, which the build bundles and the app serves from its own
 * origin; no file asks a font host for anything. Each stack keeps its fallbacks and the Noto faces for other scripts.
 */
const root = process.cwd()

const SANS = '"Fira Sans", "Trebuchet MS", "Segoe UI", "Noto Sans", "Noto Sans Arabic", sans-serif'
const HEADING = 'Jost, "Century Gothic", Futura, "Avenir Next", "Noto Sans", "Noto Sans Arabic", sans-serif'
const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace'

/** The weights `src/main.tsx` loads (plan, design decision 4). */
const WEIGHTS = [
  '@fontsource/jost/600.css',
  '@fontsource/jost/700.css',
  '@fontsource/fira-sans/400.css',
  '@fontsource/fira-sans/500.css',
  '@fontsource/fira-sans/600.css',
  '@fontsource/fira-sans/700.css',
  '@fontsource/jetbrains-mono/400.css',
  '@fontsource/jetbrains-mono/500.css',
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|css)$/.test(entry.name) ? [relative(root, path).replaceAll('\\', '/')] : []
  })
}

const SELF = 'src/app/fonts.spec.ts'
const FILES = ['index.html', ...sourceFiles(join(root, 'src')).filter((file) => file !== SELF)]

describe('fonts are the design faces, self-hosted (spec 112, US1)', () => {
  it('sets Fira Sans with its fallbacks as the text font', () => {
    expect(theme.typography.fontFamily).toBe(SANS)
  })

  it.each(['h1', 'h2', 'h3'] as const)('sets Jost with its fallbacks for %s', (variant) => {
    expect(theme.typography[variant].fontFamily).toBe(HEADING)
  })

  it('offers a mono typography variant in JetBrains Mono with its fallbacks', () => {
    expect(theme.typography.mono.fontFamily).toBe(MONO)
  })

  it('turns JetBrains Mono’s coding ligatures off, so tokens, keys and JSON read character by character', () => {
    expect(theme.typography.mono.fontVariantLigatures).toBe('none')
  })

  it('loads exactly the weights the theme uses from the packages, in the entry module', () => {
    const entry = readFileSync(join(root, 'src/main.tsx'), 'utf8')
    const imported = [...entry.matchAll(/^import ['"](@fontsource\/[^'"]+)['"]/gm)].map((match) => match[1])
    expect(imported).toEqual(WEIGHTS)
    expect(entry.match(/@fontsource/g)).toHaveLength(WEIGHTS.length)
  })

  it('loads fonts nowhere else: no other source file names @fontsource', () => {
    const others = FILES.filter((file) => file !== 'src/main.tsx' && !/\.spec\.tsx?$/.test(file))
    expect(others).toContain('src/app/theme.ts')
    expect(others.filter((file) => readFileSync(join(root, file), 'utf8').includes('@fontsource'))).toEqual([])
  })

  it('depends on the three font packages', () => {
    const manifest: { dependencies: Record<string, string> } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    expect(Object.keys(manifest.dependencies)).toEqual(
      expect.arrayContaining(['@fontsource/jost', '@fontsource/fira-sans', '@fontsource/jetbrains-mono']),
    )
  })

  it.each(FILES)('%s asks no font host and declares no font of its own', (file) => {
    const source = readFileSync(join(root, file), 'utf8')
    expect(source).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|@font-face/)
  })
})

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { theme } from './theme'

/**
 * Fonts (spec 015, research R2): free system font stacks only. No web font, no request to a font host, no dependency.
 */
const root = process.cwd()

const SANS = 'Arial, "Helvetica Neue", Helvetica, "Liberation Sans", "Noto Sans", "Noto Sans Arabic", sans-serif'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|css)$/.test(entry.name) ? [relative(root, path).replaceAll('\\', '/')] : []
  })
}

const SELF = 'src/app/fonts.spec.ts'
const FILES = ['index.html', ...sourceFiles(join(root, 'src')).filter((file) => file !== SELF)]

describe('fonts are system stacks (spec 015, US1 scenario 4)', () => {
  it('sets the sans stack as the theme font', () => {
    expect(theme.typography.fontFamily).toBe(SANS)
  })

  it('offers a mono typography variant with the mono stack', () => {
    expect(theme.typography.mono.fontFamily).toBe(MONO)
  })

  it.each(FILES)('%s requests no web font', (file) => {
    const source = readFileSync(join(root, file), 'utf8')
    expect(source).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|@font-face|@fontsource/)
  })

  it('has no @fontsource dependency', () => {
    expect(readFileSync(join(root, 'package.json'), 'utf8')).not.toContain('@fontsource')
  })
})

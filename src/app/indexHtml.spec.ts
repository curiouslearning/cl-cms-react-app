import { getContrastRatio } from '@mui/material/styles'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { palettes } from './theme'

/**
 * The cold-load placeholder in index.html (spec 004, T052): before any script has run (about 8 s on Slow 3G), the page
 * says it is loading instead of staying blank. React replaces it on its first render.
 */
const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

describe('index.html loading placeholder (T052)', () => {
  it('announces loading politely inside #root, so the first render replaces it', () => {
    document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? ''
    const root = document.getElementById('root')
    const status = root?.querySelector('[role="status"]')
    expect(status?.textContent?.trim()).toBe('Loading the CMS…')
  })

  it('is styled inline, in the theme colors, for light and dark', () => {
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? ''
    expect(style).toMatch(/prefers-color-scheme:\s*dark/)
    expect(style).toContain(palettes.light.text.secondary)
    expect(style).toContain(palettes.dark.text.secondary)
    expect(getContrastRatio(palettes.light.text.secondary, palettes.light.background.default)).toBeGreaterThanOrEqual(4.5)
    expect(getContrastRatio(palettes.dark.text.secondary, palettes.dark.background.default)).toBeGreaterThanOrEqual(4.5)
  })
})

/** The product's name (spec 015, FR-028): the browser tab, the sign-in and error screens and the README say the same. */
describe('product name (spec 015, T018)', () => {
  const NAME = 'Curious Learning · Content Management'

  it('titles the browser tab', () => {
    expect(/<title>([^<]*)<\/title>/.exec(html)?.[1]).toBe(NAME)
  })

  it('is the first line of the README', () => {
    expect(readFileSync(join(process.cwd(), 'README.md'), 'utf8').split('\n')[0]).toContain(NAME)
  })

  it('is not written as the former name anywhere in source, scripts, index.html or the README', () => {
    const former = ['Curious Reader', 'Content CMS'].join(' · ')
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
    const root = process.cwd()
    const scanned = [
      join(root, 'index.html'),
      join(root, 'README.md'),
      ...files(join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f)),
      ...files(join(root, 'scripts')),
    ]
    expect(scanned.filter((f) => readFileSync(f, 'utf8').includes(former))).toEqual([])
  })
})

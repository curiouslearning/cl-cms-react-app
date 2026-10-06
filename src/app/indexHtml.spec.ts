import { getContrastRatio } from '@mui/material/styles'
import { readFileSync } from 'node:fs'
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

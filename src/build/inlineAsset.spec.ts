import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { inlineAsset } from './inlineAsset'

/** Spec 112 (review fix 1): a font inlined as base64 would grow the render-blocking start-up stylesheet. */
describe('which assets the build inlines (spec 112)', () => {
  it.each([
    '/app/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-greek-400-normal.woff2',
    '/app/node_modules/@fontsource/jost/files/jost-cyrillic-600-normal.woff',
    'C:\\app\\node_modules\\@fontsource\\jost\\files\\jost-latin-700-normal.WOFF2',
  ])('never inlines the font file %s, however small', (file) => {
    expect(inlineAsset(file)).toBe(false)
  })

  it.each(['/app/src/assets/logo.svg', '/app/src/assets/icon.png', '/app/src/assets/woff2-notes.txt'])(
    'leaves %s to Vite’s own size limit',
    (file) => {
      expect(inlineAsset(file)).toBeUndefined()
    },
  )

  it('is the build’s inline rule', () => {
    const config = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8')
    expect(config).toMatch(/import \{ inlineAsset \} from '\.\/src\/build\/inlineAsset\.ts'/)
    expect(config).toMatch(/assetsInlineLimit: inlineAsset\b/)
  })
})

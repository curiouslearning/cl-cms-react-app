import { getContrastRatio } from '@mui/material/styles'

import { palettes, theme } from './theme'

type Scheme = keyof typeof palettes

/** Text on a background must reach 4.5:1 (WCAG 1.4.3); the focus ring and other UI parts 3:1 (WCAG 1.4.11). */
const AA_TEXT = 4.5
const AA_UI = 3

function pairs(scheme: Scheme): [string, string, string, number][] {
  const p = palettes[scheme]
  const surfaces: [string, string][] = [
    ['background', p.background.default],
    ['paper', p.background.paper],
  ]
  const onSurfaces = (
    [
      ['text', p.text.primary],
      ['secondary text', p.text.secondary],
      ['primary', p.primary.main],
      ['error', p.error.main],
      ['success', p.success.main],
      ['warning', p.warning.main],
    ] as const
  ).flatMap(([name, color]) => surfaces.map(([on, bg]): [string, string, string, number] => [`${name} on ${on}`, color, bg, AA_TEXT]))
  const filled = (['primary', 'error', 'success', 'warning'] as const).map(
    (name): [string, string, string, number] => [`text on filled ${name}`, p[name].contrastText, p[name].main, AA_TEXT],
  )
  const focus = surfaces.map(([on, bg]): [string, string, string, number] => [`focus ring on ${on}`, p.primary.main, bg, AA_UI])
  return [...onSurfaces, ...filled, ...focus]
}

describe('theme (US4, FR-003, FR-004)', () => {
  it.each(
    (['light', 'dark'] as const).flatMap((scheme) => pairs(scheme).map(([name, fg, bg, min]) => [scheme, name, fg, bg, min] as const)),
  )('%s: %s (%s on %s) reaches %d:1', (_, __, fg, bg, min) => {
    expect(getContrastRatio(fg, bg)).toBeGreaterThanOrEqual(min)
  })

  it('defines both color schemes and switches them with the OS preference', () => {
    expect(theme).toHaveProperty('colorSchemes.light.palette.success.main', palettes.light.success.main)
    expect(theme).toHaveProperty('colorSchemes.dark.palette.success.main', palettes.dark.success.main)
    expect(theme).toHaveProperty('colorSchemeSelector', 'media')
  })

  it('keeps button labels as written (no upper-casing)', () => {
    expect(theme.typography.button.textTransform).toBe('none')
  })
})

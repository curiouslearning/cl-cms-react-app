import Paper from '@mui/material/Paper'
import { alpha, decomposeColor, getContrastRatio, recomposeColor, ThemeProvider } from '@mui/material/styles'
import { render, screen } from '@testing-library/react'

import { palettes, theme } from './theme'

type Scheme = keyof typeof palettes

/** Text on a background must reach 4.5:1 (WCAG 1.4.3); the focus ring and other UI parts 3:1 (WCAG 1.4.11). */
const AA_TEXT = 4.5
const AA_UI = 3

/** A translucent color painted over an opaque one, as the browser composites it. */
function over(color: string, surface: string): string {
  const top = decomposeColor(color)
  const bottom = decomposeColor(surface)
  const alpha = top.values[3] ?? 1
  const mixed = [0, 1, 2].map((i) => Math.round((top.values[i] ?? 0) * alpha + (bottom.values[i] ?? 0) * (1 - alpha)))
  return recomposeColor({ type: 'rgb', values: [mixed[0] ?? 0, mixed[1] ?? 0, mixed[2] ?? 0] })
}

/**
 * Every surface text sits on (QA MUI-2, MUI-3): the page and paper, the tinted `action.hover` areas (inventory core
 * sections, code, the token box, the preview stage), `action.selected` (the active nav item, filled badges), each
 * over the page and over paper. Raised Paper (dialogs, toasts) has no elevation overlay (checked below), so it is
 * `paper`. Outlined badges are transparent, so they sit on one of these.
 */
function surfaces(scheme: Scheme): [string, string][] {
  const p = theme.colorSchemes[scheme]?.palette
  if (!p) throw new Error(`no ${scheme} scheme`)
  const { default: page, paper } = p.background
  return [
    ['page', page],
    ['paper', paper],
    ['action.hover on page', over(p.action.hover, page)],
    ['action.hover on paper', over(p.action.hover, paper)],
    ['action.selected on page', over(p.action.selected, page)],
    ['action.selected on paper', over(p.action.selected, paper)],
  ]
}

function pairs(scheme: Scheme): [string, string, string, number][] {
  const p = palettes[scheme]
  const texts = [
    ['text', p.text.primary],
    ['secondary text', p.text.secondary],
    ['primary', p.primary.main],
    ['error', p.error.main],
    ['success', p.success.main],
    ['warning', p.warning.main],
  ] as const
  const onSurfaces = texts.flatMap(([name, color]) =>
    surfaces(scheme).map(([on, bg]): [string, string, string, number] => [`${name} on ${on}`, color, bg, AA_TEXT]),
  )
  const filled = (['primary', 'error', 'success', 'warning'] as const).map(
    (name): [string, string, string, number] => [`text on filled ${name}`, p[name].contrastText, p[name].main, AA_TEXT],
  )
  // Button states (T057): a filled button hovered or pressed takes the colour's `dark` shade; an outlined or text button
  // hovered or pressed gets a tint of its colour (`action.hoverOpacity`) over the page or paper.
  const built = theme.colorSchemes[scheme]?.palette
  if (!built) throw new Error(`no ${scheme} scheme`)
  const states = (['primary', 'error', 'success', 'warning'] as const).flatMap((name): [string, string, string, number][] => {
    const tint = alpha(built[name].main, built.action.hoverOpacity)
    return [
      [`text on hovered/pressed filled ${name}`, built[name].contrastText, built[name].dark, AA_TEXT],
      [`${name} on hovered/pressed outlined button on page`, built[name].main, over(tint, built.background.default), AA_TEXT],
      [`${name} on hovered/pressed outlined button on paper`, built[name].main, over(tint, built.background.paper), AA_TEXT],
    ]
  })
  const focus = surfaces(scheme).map(([on, bg]): [string, string, string, number] => [`focus ring on ${on}`, p.primary.main, bg, AA_UI])
  return [...onSurfaces, ...filled, ...states, ...focus]
}

describe('theme (US4, FR-003, FR-004)', () => {
  it.each(
    (['light', 'dark'] as const).flatMap((scheme) => pairs(scheme).map(([name, fg, bg, min]) => [scheme, name, fg, bg, min] as const)),
  )('%s: %s (%s on %s) reaches %d:1', (_, __, fg, bg, min) => {
    expect(getContrastRatio(fg, bg)).toBeGreaterThanOrEqual(min)
  })

  it.each([6, 24])('draws raised Paper (elevation %d: toasts, dialogs) on the plain paper color, with no overlay', (elevation) => {
    // MUI lightens raised dark Paper with a gradient overlay, which lowered dialog text below AA (QA MUI-3).
    render(
      <ThemeProvider theme={theme}>
        <Paper elevation={elevation}>raised</Paper>
      </ThemeProvider>,
    )
    expect(getComputedStyle(screen.getByText('raised')).backgroundImage).toBe('none')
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

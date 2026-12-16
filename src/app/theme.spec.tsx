import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import NativeSelect from '@mui/material/NativeSelect'
import OutlinedInput from '@mui/material/OutlinedInput'
import Paper from '@mui/material/Paper'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { alpha, decomposeColor, getContrastRatio, recomposeColor, ThemeProvider } from '@mui/material/styles'
import { render, screen } from '@testing-library/react'

import { STATUS_TONES } from '@/shared/ui/status-tones'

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
    ['selectedRow', p.selectedRow],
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
    ['info', p.info.main],
  ] as const
  const onSurfaces = texts.flatMap(([name, color]) =>
    surfaces(scheme).map(([on, bg]): [string, string, string, number] => [`${name} on ${on}`, color, bg, AA_TEXT]),
  )
  const filled = (['primary', 'error', 'success', 'warning', 'info'] as const).map(
    (name): [string, string, string, number] => [`text on filled ${name}`, p[name].contrastText, p[name].main, AA_TEXT],
  )
  // Button states (T057): a filled button hovered or pressed takes the colour's `dark` shade; an outlined or text button
  // hovered or pressed gets a tint of its colour (`action.hoverOpacity`) over the page or paper.
  const built = theme.colorSchemes[scheme]?.palette
  if (!built) throw new Error(`no ${scheme} scheme`)
  const states = (['primary', 'error', 'success', 'warning', 'info'] as const).flatMap((name): [string, string, string, number][] => {
    const tint = alpha(built[name].main, built.action.hoverOpacity)
    return [
      [`text on hovered/pressed filled ${name}`, built[name].contrastText, built[name].dark, AA_TEXT],
      [`${name} on hovered/pressed outlined button on page`, built[name].main, over(tint, built.background.default), AA_TEXT],
      [`${name} on hovered/pressed outlined button on paper`, built[name].main, over(tint, built.background.paper), AA_TEXT],
    ]
  })
  const focus = surfaces(scheme).map(([on, bg]): [string, string, string, number] => [`focus ring on ${on}`, p.primary.main, bg, AA_UI])
  const bordered = surfaces(scheme)
    .filter(([on]) => on === 'page' || on === 'paper')
    .map(([on, bg]): [string, string, string, number] => [`control border on ${on}`, p.controlBorder, bg, AA_UI])
  const statuses = STATUS_TONES.flatMap((tone): [string, string, string, number][] => [
    [`status ${tone}: label on its tint`, p.status[tone].fg, p.status[tone].bg, AA_TEXT],
    [`status ${tone}: label on paper`, p.status[tone].fg, p.background.paper, AA_TEXT],
    // A tone's tint can sit behind body and secondary text (spec 015, T013).
    [`status ${tone}: text on its tint`, p.text.primary, p.status[tone].bg, AA_TEXT],
    [`status ${tone}: secondary text on its tint`, p.text.secondary, p.status[tone].bg, AA_TEXT],
    [`status ${tone}: error text on its tint`, p.error.main, p.status[tone].bg, AA_TEXT],
    [`status ${tone}: primary link on its tint`, p.primary.main, p.status[tone].bg, AA_TEXT],
  ])
  // Review of PR #37 (spec 112, T017): the pairs the first pass left unasserted.
  const page = built.background.default
  const paper = built.background.paper
  const darkText = surfaces(scheme).map(([on, bg]): [string, string, string, number] => [`primary.dark on ${on}`, p.primary.dark, bg, AA_TEXT])
  const outlined = (
    [
      ['page', page],
      ['paper', paper],
    ] as const
  ).map(([on, bg]): [string, string, string, number] => [`outline on ${on}`, p.outline, bg, AA_UI])
  const secondary: [string, string, string, number][] = [
    ['text on filled secondary', built.secondary.contrastText, built.secondary.main, AA_TEXT],
    ['text on hovered/pressed filled secondary', built.secondary.contrastText, built.secondary.dark, AA_TEXT],
  ]
  const statusOnPage = STATUS_TONES.flatMap((tone): [string, string, string, number][] => [
    [`status ${tone}: label on page`, p.status[tone].fg, page, AA_TEXT],
    [`status ${tone}: label on selectedRow`, p.status[tone].fg, p.selectedRow, AA_TEXT],
  ])
  // A busy button is `aria-disabled` and dimmed to 0.7 opacity (`src/shared/ui/button.tsx`): its label must still reach
  // 3:1 against what it sits on, the page or paper for text and outlined buttons, its own dimmed fill for filled ones.
  // Opacity dims the button as a whole, so the label and the fill are each blended 70/30 with the surface below.
  const dim = (color: string, bg: string) => over(alpha(color, 0.7), bg)
  const dimmed = (
    [
      ['page', page],
      ['paper', paper],
    ] as const
  ).flatMap(([on, bg]): [string, string, string, number][] => [
    [`dimmed text/outlined primary button on ${on}`, dim(built.primary.main, bg), bg, AA_UI],
    ...(['primary', 'error', 'success', 'secondary'] as const).map((name): [string, string, string, number] => [
      `dimmed filled ${name} button on ${on}`,
      dim(built[name].contrastText, bg),
      dim(built[name].main, bg),
      AA_UI,
    ]),
  ])
  return [...onSurfaces, ...filled, ...states, ...focus, ...bordered, ...statuses, ...darkText, ...outlined, ...secondary, ...statusOnPage, ...dimmed]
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

  it('has no palette of its own for the menu: it uses the page\'s tokens (spec 112, US3)', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(palettes[scheme]).not.toHaveProperty('sidebar')
      expect(theme.colorSchemes[scheme]?.palette).not.toHaveProperty('sidebar')
    }
  })

  it('defines both color schemes and switches them with an attribute the Appearance select sets (spec 112, US4)', () => {
    expect(theme).toHaveProperty('colorSchemes.light.palette.success.main', palettes.light.success.main)
    expect(theme).toHaveProperty('colorSchemes.dark.palette.success.main', palettes.dark.success.main)
    expect(theme).toHaveProperty('colorSchemeSelector', 'data-mui-color-scheme')
  })

  it('exposes the new tokens in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const p = theme.colorSchemes[scheme]?.palette
      expect(p?.outline).toBe(palettes[scheme].outline)
      expect(p?.controlBorder).toBe(palettes[scheme].controlBorder)
      expect(p?.rowDivider).toBe(palettes[scheme].rowDivider)
      expect(p?.selectedRow).toBe(palettes[scheme].selectedRow)
      expect(p?.info.main).toBe(palettes[scheme].info.main)
      expect(p?.status.green.bg).toBe(palettes[scheme].status.green.bg)
    }
    expect(theme.shape.cardRadius).toBe(16)
    expect(theme.shape.borderRadius).toBe(8)
  })

  it('uses the Curious Learning design in the light scheme (spec 112, US1)', () => {
    const p = palettes.light
    expect(p.primary).toMatchObject({ main: '#AA0050', dark: '#8A0042', contrastText: '#FFFFFF' })
    expect(p.text).toEqual({ primary: '#000000', secondary: '#5C5657' })
    expect(p.background).toEqual({ default: '#F6F3F1', paper: '#FFFFFF' })
    expect(p.divider).toBe('#D9D4D3')
    expect(p.outline).toBe('#8C8584')
    expect(p.controlBorder).toBe('#8C8584')
    expect(p.rowDivider).toBe('#ECE8E6')
    expect(p.selectedRow).toBe('#FBEEF3')
    expect(p.error.main).toBe('#A2281C')
    expect(p.success.main).toBe('#1E6B3A')
    expect(p.warning.main).toBe('#7A5A00')
    expect(p.info.main).toBe('#176560')
    expect(p.status).toEqual({
      green: { bg: '#E2F4E8', fg: '#1E6B3A' },
      purple: { bg: '#FBEEF3', fg: '#6E0034' },
      grey: { bg: '#EFEBE9', fg: '#5C5657' },
      red: { bg: '#FCE8E6', fg: '#A2281C' },
      amber: { bg: '#FAE3A6', fg: '#7A5A00' },
      blue: { bg: '#E8F6F5', fg: '#176560' },
    })
  })

  it('derives the dark scheme from the design: its hues on warm dark surfaces (spec 112, US2)', () => {
    const p = palettes.dark
    expect(p.primary).toMatchObject({ main: '#F27BAE', dark: '#F7A6C8', contrastText: '#1E1B1C' })
    expect(p.text).toEqual({ primary: '#F6F3F1', secondary: '#B8B0B1' })
    expect(p.background).toEqual({ default: '#141213', paper: '#1E1B1C' })
    expect(p.divider).toBe('#3A3536')
    expect(p.outline).toBe('#857D7E')
    expect(p.controlBorder).toBe('#857D7E')
    expect(p.rowDivider).toBe('#2C2829')
    expect(p.selectedRow).toBe('#3A1A28')
    expect(p.error.main).toBe('#FF8A80')
    expect(p.success.main).toBe('#6FD18F')
    expect(p.warning).toMatchObject({ main: '#F4BF3B', dark: '#F7CF6B' })
    expect(p.info).toMatchObject({ main: '#5CC4BC', dark: '#86D4CE' })
    expect(p.status).toEqual({
      green: { bg: '#17331F', fg: '#7FD69B' },
      purple: { bg: '#3A1A28', fg: '#F5A3C5' },
      grey: { bg: '#2C2829', fg: '#C9C1C2' },
      red: { bg: '#3D1B18', fg: '#FF9F96' },
      amber: { bg: '#3A2D0E', fg: '#F4BF3B' },
      blue: { bg: '#123432', fg: '#6FD0C8' },
    })
  })

  it('sets the page title (h1) to 36px / 42px / 700 and section titles (h2) to 18px / 700, as the canvas', () => {
    expect(theme.typography.h1).toMatchObject({ fontSize: '2.25rem', lineHeight: '2.625rem', fontWeight: 700 })
    expect(theme.typography.h2).toMatchObject({ fontSize: '1.125rem', fontWeight: 700 })
  })

  it('keeps button labels as written (no upper-casing)', () => {
    expect(theme.typography.button.textTransform).toBe('none')
  })

  describe('component overrides (T004)', () => {
    const styled = (ui: React.ReactElement) => {
      render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>)
    }
    /** jsdom drops `border-color: var(...)` from computed styles, so those rules are read from the emitted CSS. */
    const emittedCss = () =>
      Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .map((rule) => rule.cssText)
        .join('\n')
        .replaceAll(' ', '')

    it('gives buttons 8px corners and a 40px height, outlined ones the outline border', () => {
      // The outline border follows the canvas (border-strong, spec 112). It stays a token of its own: a button's text
      // label identifies it, so WCAG 1.4.11 does not need its border; only text fields and selects need the 3:1 boundary.
      styled(<Button variant="outlined">Go</Button>)
      const style = getComputedStyle(screen.getByRole('button', { name: 'Go' }))
      expect(style.borderRadius).toBe('8px')
      expect(style.minHeight).toBe('40px')
      expect(emittedCss()).toContain('border-color:var(--mui-palette-outline)')
    })

    it('draws text fields and selects with the control border and 8px corners', () => {
      styled(<OutlinedInput inputProps={{ 'aria-label': 'Name' }} />)
      const root = screen.getByRole('textbox', { name: 'Name' }).parentElement as HTMLElement
      expect(getComputedStyle(root).borderRadius).toBe('8px')
      expect(emittedCss()).toContain('.MuiOutlinedInput-notchedOutline{border-color:var(--mui-palette-controlBorder);')
    })

    it('draws a native select with the control border', () => {
      styled(
        <NativeSelect input={<OutlinedInput inputProps={{ 'aria-label': 'Pick' }} />}>
          <option>One</option>
        </NativeSelect>,
      )
      expect(screen.getByRole('combobox', { name: 'Pick' })).toBeInTheDocument()
      expect(emittedCss()).toContain('.MuiOutlinedInput-notchedOutline{border-color:var(--mui-palette-controlBorder);')
    })

    it('makes chips pills', () => {
      styled(<Chip label="Pill" />)
      expect(getComputedStyle(screen.getByText('Pill').parentElement as HTMLElement).borderRadius).toBe('999px')
    })

    it('draws outlined Paper with the card radius (16px, the canvas) and the divider border', () => {
      styled(<Paper variant="outlined">Card</Paper>)
      expect(getComputedStyle(screen.getByText('Card')).borderRadius).toBe('16px')
      expect(emittedCss()).toContain('border-color:var(--mui-palette-divider)')
    })

    it('draws table headers in secondary text and rows with the row divider', () => {
      styled(
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Head</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      )
      expect(getComputedStyle(screen.getByRole('columnheader', { name: 'Head' })).color).toContain('--mui-palette-text-secondary')
      expect(getComputedStyle(screen.getByRole('cell', { name: 'Body' })).borderBottomColor).toContain('--mui-palette-rowDivider')
    })

    it('marks the selected tab with a primary underline', () => {
      styled(
        <Tabs value={0}>
          <Tab label="One" />
        </Tabs>,
      )
      expect(getComputedStyle(screen.getByRole('tab', { name: 'One' })).color).toContain('--mui-palette-primary-main')
    })

    it('draws links in the primary colour', () => {
      styled(<Link href="#x">Here</Link>)
      expect(getComputedStyle(screen.getByRole('link', { name: 'Here' })).color).toContain('--mui-palette-primary-main')
    })
  })
})

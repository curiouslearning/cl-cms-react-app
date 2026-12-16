import type { CSSProperties } from 'react'
import { createTheme } from '@mui/material/styles'

/**
 * The CMS theme (Constitution V): every color, font and radius the UI uses. Palettes carry the former design tokens
 * (the former `src/index.css`, OKLCH converted to sRGB; specs/004-mui-migration/research.md §R4) and switch with the operating
 * system's `prefers-color-scheme` through CSS variables, so there is no flash on load. Text colors are checked for
 * WCAG AA in `theme.spec.tsx`.
 */

// The theme uses CSS variables (MUI's documented typing switch), so `theme.vars` and `theme.colorSchemes` are typed.
declare module '@mui/material/styles' {
  interface CssThemeVariables {
    enabled: true
  }
  interface StatusColors {
    bg: string
    fg: string
  }
  interface SidebarColors {
    bg: string
    text: string
    textStrong: string
    muted: string
    active: string
    accent: string
    card: string
    avatar: string
    divider: string
    brand: string
    brandGlyph: string
  }
  interface Palette {
    /** Button and chip border. */
    outline: string
    /** Text field and select border: 3:1 against the surface (WCAG 1.4.11). */
    controlBorder: string
    rowDivider: string
    selectedRow: string
    status: Record<'green' | 'purple' | 'grey' | 'red' | 'amber' | 'blue', StatusColors>
    sidebar: SidebarColors
  }
  interface PaletteOptions {
    outline?: string
    controlBorder?: string
    rowDivider?: string
    selectedRow?: string
    status?: Palette['status']
    sidebar?: SidebarColors
  }
  interface TypographyVariants {
    /** Ids, snapshot names and code: the monospace stack. */
    mono: CSSProperties
  }
  interface TypographyVariantsOptions {
    mono?: CSSProperties
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    mono: true
  }
}

declare module '@mui/system' {
  interface Shape {
    /** Radius of cards and panels (the mockup's 12px); `borderRadius` stays the 8px of controls. */
    cardRadius: number
  }
}

// The design's faces (spec 112): Fira Sans for text, Jost for headings, JetBrains Mono for ids and codes, self-hosted
// (`src/main.tsx` loads them), each followed by the design's fallbacks. "Noto Sans" and "Noto Sans Arabic" are
// installed-font names only (nothing is downloaded): where a machine has them, Arabic, Devanagari and other scripts the
// first fonts lack get a matching face instead of a mismatched fallback.
export const SANS = '"Fira Sans", "Trebuchet MS", "Segoe UI", "Noto Sans", "Noto Sans Arabic", sans-serif'
export const HEADING = 'Jost, "Century Gothic", Futura, "Avenir Next", "Noto Sans", "Noto Sans Arabic", sans-serif'
export const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace'

/** Light and dark palettes, exported for the contrast test. Values: specs/015-ux-visual-design/research.md R1, R3, R4. */
export const palettes = {
  light: {
    primary: { main: '#B4410F', dark: '#8A300A', contrastText: '#FFFFFF' },
    secondary: { main: '#EEECE7', contrastText: '#1C1E21' },
    error: { main: '#A2281C', contrastText: '#FFFFFF' },
    success: { main: '#1E6B3A', contrastText: '#FFFFFF' },
    warning: { main: '#7A4F00', contrastText: '#FFFFFF' },
    info: { main: '#2B4C8C', contrastText: '#FFFFFF' },
    text: { primary: '#1C1E21', secondary: '#5E6168' },
    background: { default: '#F6F5F2', paper: '#FFFFFF' },
    divider: '#E4E2DC',
    // Button border; the boundary of a text field or select must reach 3:1 (WCAG 1.4.11), hence `controlBorder`.
    outline: '#D6D3CB',
    controlBorder: '#8C8A84',
    rowDivider: '#EEECE7',
    selectedRow: '#FFF4EE',
    // Tints for hovered/selected and tinted areas, light enough for every text color to stay AA (theme.spec).
    action: { hover: 'rgba(0, 0, 0, 0.04)', hoverOpacity: 0.04, selected: 'rgba(0, 0, 0, 0.06)', selectedOpacity: 0.06 },
    status: {
      green: { bg: '#E2F4E8', fg: '#1E6B3A' },
      purple: { bg: '#F0E9FB', fg: '#5B3A99' },
      grey: { bg: '#EEEEEC', fg: '#4A4D52' },
      red: { bg: '#FCE8E6', fg: '#A2281C' },
      amber: { bg: '#FFF1D6', fg: '#7A4F00' },
      blue: { bg: '#E8EEF9', fg: '#2B4C8C' },
    },
    sidebar: {
      bg: '#1C1E21',
      text: '#C9CCD1',
      textStrong: '#FFFFFF',
      muted: '#8B9098',
      active: '#2E3238',
      accent: '#FF8A5C',
      card: '#26292D',
      avatar: '#3A3E44',
      divider: '#2E3136',
      brand: '#FF6B35',
      brandGlyph: '#1C1E21',
    },
  },
  dark: {
    // `dark` is the hovered/pressed shade of a filled button. On a dark page it is lighter than `main`, so the button's
    // dark text keeps AA contrast (MUI's default, a darker shade, gave 3.64:1 on error, QA T057).
    primary: { main: '#FF8A5C', dark: '#FFA37F', contrastText: '#1C1E21' },
    secondary: { main: '#2E3136', contrastText: '#F2F1EE' },
    error: { main: '#FF8A80', dark: '#FFA8A0', contrastText: '#1C1E21' },
    success: { main: '#6FD18F', dark: '#8FDDA8', contrastText: '#1C1E21' },
    warning: { main: '#F0B64A', dark: '#F5C877', contrastText: '#1C1E21' },
    info: { main: '#8FB0F0', dark: '#A9C3F4', contrastText: '#1C1E21' },
    text: { primary: '#F2F1EE', secondary: '#A9ACB3' },
    background: { default: '#121315', paper: '#1C1E21' },
    divider: '#2E3136',
    outline: '#3A3E44',
    controlBorder: '#7C8088',
    rowDivider: '#26292D',
    selectedRow: '#2A2420',
    action: { hover: 'rgba(255, 255, 255, 0.05)', hoverOpacity: 0.05, selected: 'rgba(255, 255, 255, 0.1)', selectedOpacity: 0.1 },
    status: {
      green: { bg: '#17331F', fg: '#7FD69B' },
      purple: { bg: '#2A2140', fg: '#C2A8F0' },
      grey: { bg: '#2A2C30', fg: '#C3C6CC' },
      red: { bg: '#3D1B18', fg: '#FF9F96' },
      amber: { bg: '#3A2D0E', fg: '#F0C36A' },
      blue: { bg: '#1B2A47', fg: '#9DB8F2' },
    },
    sidebar: {
      bg: '#0E0F11',
      text: '#C9CCD1',
      textStrong: '#FFFFFF',
      muted: '#8B9098',
      active: '#2E3238',
      accent: '#FF8A5C',
      card: '#1A1C1F',
      avatar: '#3A3E44',
      divider: '#2E3136',
      brand: '#FF6B35',
      brandGlyph: '#0E0F11',
    },
  },
} as const

/**
 * The keyboard focus ring (WCAG 2.4.7; 1.4.11, checked in `theme.spec.tsx`): 2px in the primary color, offset from the
 * control. MUI resets `outline: 0` on ButtonBase and Link, which beats a global `:focus-visible` rule, so the ring is
 * also set on their own focus-visible state (QA finding MUI-1).
 */
const focusRing = { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: 2 } as const

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: { light: { palette: palettes.light }, dark: { palette: palettes.dark } },
  shape: { borderRadius: 8, cardRadius: 12 },
  typography: {
    fontFamily: SANS,
    mono: { fontFamily: MONO },
    h1: { fontFamily: HEADING, fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 },
    h2: { fontFamily: HEADING, fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
    h3: { fontFamily: HEADING, fontSize: '1rem', fontWeight: 600 },
    h4: { fontSize: '1rem', fontWeight: 600 },
    h5: { fontSize: '1.125rem', fontWeight: 600 },
    h6: { fontSize: '1rem', fontWeight: 600 },
    subtitle1: { fontSize: '1rem', fontWeight: 600 },
    body1: { fontSize: '0.875rem' },
    body2: { fontSize: '0.8125rem' },
    caption: { fontSize: '0.75rem' },
    button: { textTransform: 'none', fontWeight: 600, fontSize: '0.875rem' },
  },
  components: {
    MuiCssBaseline: {
      // Everything else focusable by keyboard (native links, <summary>, …).
      styleOverrides: { '*:focus-visible': focusRing },
    },
    // No ripple: the focus ring is the focus cue.
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: { root: { '&.Mui-focusVisible, &:focus-visible': focusRing } },
    },
    // Text fields and selects: the same ring around the field, on top of MUI's thicker focused border.
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 8,
          backgroundColor: theme.vars.palette.background.paper,
          '&.Mui-focused': focusRing,
          // The boundary of a field is its only cue, so it takes the 3:1 control border (research R3).
          '& .MuiOutlinedInput-notchedOutline': { borderColor: theme.vars.palette.controlBorder },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: theme.vars.palette.text.secondary },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: theme.vars.palette.primary.main },
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 8, minHeight: 40 },
        sizeSmall: { minHeight: 36 },
        outlined: ({ theme }) => ({
          borderColor: theme.vars.palette.outline,
          '&:hover': { borderColor: theme.vars.palette.outline },
        }),
      },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: 999, fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' } } },
    // No elevation overlay: raised dark Paper (dialogs, toasts) keeps the paper color its text is checked against
    // (the overlay lowered dialog text below AA, QA MUI-3). Shadows still mark the elevation.
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: ({ theme }) => ({ borderRadius: 12, borderColor: theme.vars.palette.divider }),
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }) => ({ borderBottomColor: theme.vars.palette.rowDivider }),
        head: ({ theme }) => ({ color: theme.vars.palette.text.secondary, fontWeight: 500, fontSize: '0.75rem' }),
      },
    },
    MuiTab: {
      styleOverrides: {
        root: ({ theme }) => ({
          fontWeight: 600,
          '&.Mui-selected': { color: theme.vars.palette.primary.main },
        }),
      },
    },
    MuiTabs: {
      styleOverrides: { indicator: ({ theme }) => ({ height: 2, backgroundColor: theme.vars.palette.primary.main }) },
    },
    MuiLink: {
      styleOverrides: {
        root: ({ theme }) => ({
          color: theme.vars.palette.primary.main,
          textDecorationColor: 'currentColor',
          '&:hover': { color: theme.vars.palette.primary.dark },
          '&.Mui-focusVisible, &:focus-visible': focusRing,
        }),
      },
    },
    // The temporary navigation drawer is the sidebar (spec 015): it takes the sidebar's colours.
    MuiDrawer: {
      styleOverrides: {
        paper: ({ theme }) => ({
          backgroundColor: theme.vars.palette.sidebar.bg,
          color: theme.vars.palette.sidebar.text,
          backgroundImage: 'none',
        }),
      },
    },
  },
})

import type { CSSProperties } from 'react'
import { createTheme } from '@mui/material/styles'

/**
 * The CMS theme (Constitution V): every color, font and radius the UI uses. The light palette, the type and the shape
 * are the Curious Learning design system (spec 112: the design canvas's tokens and, where they differ, the canvas); the
 * dark palette is derived from the same colours. Both are CSS variables. Text colors are checked for WCAG AA in
 * `theme.spec.tsx`.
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
    /** Radius of cards and panels (the canvas's 16px, radius-lg); `borderRadius` stays the 8px of controls. */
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

/** Light and dark palettes, exported for the contrast test. Values: specs/112-design-system/spec.md, Clarifications. */
export const palettes = {
  light: {
    // The Curious Learning design (spec 112): the tokens of the design canvas, and the canvas's own values where they
    // differ (page, selected row, row divider, the semantic and status colours the tokens lack).
    primary: { main: '#AA0050', dark: '#8A0042', contrastText: '#FFFFFF' },
    secondary: { main: '#EFEBE9', contrastText: '#000000' },
    error: { main: '#A2281C', contrastText: '#FFFFFF' },
    success: { main: '#1E6B3A', contrastText: '#FFFFFF' },
    warning: { main: '#7A5A00', contrastText: '#FFFFFF' },
    info: { main: '#176560', contrastText: '#FFFFFF' },
    text: { primary: '#000000', secondary: '#5C5657' },
    background: { default: '#F6F3F1', paper: '#FFFFFF' },
    divider: '#D9D4D3',
    // Button border (border-strong, as the canvas draws outlined buttons); the boundary of a text field or select must
    // reach 3:1 (WCAG 1.4.11), hence `controlBorder`, the same value today but a token of its own.
    outline: '#8C8584',
    controlBorder: '#8C8584',
    rowDivider: '#ECE8E6',
    selectedRow: '#FBEEF3',
    // Tints for hovered/selected and tinted areas, light enough for every text color to stay AA (theme.spec).
    action: { hover: 'rgba(0, 0, 0, 0.04)', hoverOpacity: 0.04, selected: 'rgba(0, 0, 0, 0.06)', selectedOpacity: 0.06 },
    status: {
      green: { bg: '#E2F4E8', fg: '#1E6B3A' },
      // The canvas's "Flagged by AI" (magenta-50 / magenta-900); the design has no purple.
      purple: { bg: '#FBEEF3', fg: '#6E0034' },
      grey: { bg: '#EFEBE9', fg: '#5C5657' },
      red: { bg: '#FCE8E6', fg: '#A2281C' },
      amber: { bg: '#FAE3A6', fg: '#7A5A00' },
      // Teal, as the canvas's info notices and "In setup" chips.
      blue: { bg: '#E8F6F5', fg: '#176560' },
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
    // Derived from the design (spec 112; the design defines a light theme only): its magenta, yellow and teal lightened
    // for warm dark surfaces. `dark` is the hovered/pressed shade of a filled button. On a dark page it is lighter than
    // `main`, so the button's dark text keeps AA contrast (MUI's default, a darker shade, gave 3.64:1 on error, QA T057).
    primary: { main: '#F27BAE', dark: '#F7A6C8', contrastText: '#1E1B1C' },
    secondary: { main: '#2C2829', contrastText: '#F6F3F1' },
    error: { main: '#FF8A80', dark: '#FFA8A0', contrastText: '#1E1B1C' },
    success: { main: '#6FD18F', dark: '#8FDDA8', contrastText: '#1E1B1C' },
    // The brand yellow (yellow-500), readable as text on dark surfaces.
    warning: { main: '#F4BF3B', dark: '#F7CF6B', contrastText: '#1E1B1C' },
    info: { main: '#5CC4BC', dark: '#86D4CE', contrastText: '#1E1B1C' },
    text: { primary: '#F6F3F1', secondary: '#B8B0B1' },
    background: { default: '#141213', paper: '#1E1B1C' },
    divider: '#3A3536',
    outline: '#857D7E',
    controlBorder: '#857D7E',
    rowDivider: '#2C2829',
    // Magenta on dark: the selected row and the current menu item.
    selectedRow: '#3A1A28',
    action: { hover: 'rgba(255, 255, 255, 0.05)', hoverOpacity: 0.05, selected: 'rgba(255, 255, 255, 0.1)', selectedOpacity: 0.1 },
    status: {
      green: { bg: '#17331F', fg: '#7FD69B' },
      purple: { bg: '#3A1A28', fg: '#F5A3C5' },
      grey: { bg: '#2C2829', fg: '#C9C1C2' },
      red: { bg: '#3D1B18', fg: '#FF9F96' },
      amber: { bg: '#3A2D0E', fg: '#F4BF3B' },
      blue: { bg: '#123432', fg: '#6FD0C8' },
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
  shape: { borderRadius: 8, cardRadius: 16 },
  typography: {
    fontFamily: SANS,
    mono: { fontFamily: MONO },
    h1: { fontFamily: HEADING, fontSize: '2.25rem', fontWeight: 700, lineHeight: '2.625rem' },
    h2: { fontFamily: HEADING, fontSize: '1.125rem', fontWeight: 700, lineHeight: 1.4 },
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
        outlined: ({ theme }) => ({ borderRadius: theme.shape.cardRadius, borderColor: theme.vars.palette.divider }),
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

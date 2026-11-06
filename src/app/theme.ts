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

export const SANS = 'Arial, "Helvetica Neue", Helvetica, "Liberation Sans", sans-serif'
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace'

/** Light and dark palettes, exported for the contrast test. */
export const palettes = {
  light: {
    primary: { main: '#171717', contrastText: '#fafafa' },
    secondary: { main: '#f5f5f5', contrastText: '#171717' },
    // Darker than the former token (#e7000b) so error text stays AA on the tinted surfaces (QA MUI-2).
    error: { main: '#dd000a', contrastText: '#ffffff' },
    success: { main: '#007e46', contrastText: '#ffffff' },
    warning: { main: '#8e5400', contrastText: '#ffffff' },
    // Secondary text darker than the former token (#737373: 4.34:1 on action.hover, QA MUI-2).
    text: { primary: '#0a0a0a', secondary: '#6d6d6d' },
    background: { default: '#ffffff', paper: '#ffffff' },
    divider: '#e5e5e5',
    // Tints for hovered/selected and tinted areas, light enough for every text color to stay AA (theme.spec).
    action: { hover: 'rgba(0, 0, 0, 0.04)', hoverOpacity: 0.04, selected: 'rgba(0, 0, 0, 0.06)', selectedOpacity: 0.06 },
  },
  dark: {
    // `dark` is the hovered/pressed shade of a filled button. On a dark page it is lighter than `main`, so the button's
    // dark text keeps AA contrast (MUI's default, a darker shade, gave 3.64:1 on error, QA T057).
    primary: { main: '#e5e5e5', dark: '#f5f5f5', contrastText: '#171717' },
    secondary: { main: '#262626', contrastText: '#fafafa' },
    error: { main: '#ff6467', dark: '#ff8a8c', contrastText: '#0a0a0a' },
    success: { main: '#43c07a', dark: '#6dd298', contrastText: '#0a0a0a' },
    warning: { main: '#edb345', dark: '#f3c66e', contrastText: '#0a0a0a' },
    text: { primary: '#fafafa', secondary: '#a1a1a1' },
    background: { default: '#0a0a0a', paper: '#171717' },
    divider: 'rgba(255, 255, 255, 0.1)',
    action: { hover: 'rgba(255, 255, 255, 0.05)', hoverOpacity: 0.05, selected: 'rgba(255, 255, 255, 0.1)', selectedOpacity: 0.1 },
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
  shape: { borderRadius: 8 },
  typography: {
    // Free system stacks only (spec 015, research R2): no web font, no request, no dependency.
    fontFamily: SANS,
    mono: { fontFamily: MONO },
    button: { textTransform: 'none', fontWeight: 500 },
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
    MuiLink: { styleOverrides: { root: { '&.Mui-focusVisible, &:focus-visible': focusRing } } },
    // Text fields and selects: the same ring around the field, on top of MUI's thicker focused border.
    MuiOutlinedInput: { styleOverrides: { root: { '&.Mui-focused': focusRing } } },
    MuiButton: { defaultProps: { disableElevation: true } },
    // No elevation overlay: raised dark Paper (dialogs, toasts) keeps the paper color its text is checked against
    // (the overlay lowered dialog text below AA, QA MUI-3). Shadows still mark the elevation.
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
})

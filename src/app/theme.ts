import { createTheme } from '@mui/material/styles'

/**
 * The CMS theme (Constitution V): every color, font and radius the UI uses. Palettes carry the former design tokens
 * (the former `src/index.css`, OKLCH converted to sRGB; specs/004-mui-migration/research.md §R4) and switch with the operating
 * system's `prefers-color-scheme` through CSS variables, so there is no flash on load. Text colors are checked for
 * WCAG AA in `theme.spec.ts`.
 */

/** Light and dark palettes, exported for the contrast test. */
export const palettes = {
  light: {
    primary: { main: '#171717', contrastText: '#fafafa' },
    secondary: { main: '#f5f5f5', contrastText: '#171717' },
    // #e7000b from the tokens measures 4.62:1 on white; kept.
    error: { main: '#e7000b', contrastText: '#ffffff' },
    success: { main: '#007e46', contrastText: '#ffffff' },
    warning: { main: '#8e5400', contrastText: '#ffffff' },
    text: { primary: '#0a0a0a', secondary: '#737373' },
    background: { default: '#ffffff', paper: '#ffffff' },
    divider: '#e5e5e5',
  },
  dark: {
    primary: { main: '#e5e5e5', contrastText: '#171717' },
    secondary: { main: '#262626', contrastText: '#fafafa' },
    error: { main: '#ff6467', contrastText: '#0a0a0a' },
    success: { main: '#43c07a', contrastText: '#0a0a0a' },
    warning: { main: '#edb345', contrastText: '#0a0a0a' },
    text: { primary: '#fafafa', secondary: '#a1a1a1' },
    background: { default: '#0a0a0a', paper: '#171717' },
    divider: 'rgba(255, 255, 255, 0.1)',
  },
} as const

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: { light: { palette: palettes.light }, dark: { palette: palettes.dark } },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif',
    button: { textTransform: 'none', fontWeight: 500 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: (t) => ({
        // A visible, high-contrast focus indicator on everything focusable by keyboard (WCAG 2.4.7, 1.4.11).
        '*:focus-visible': {
          outline: `2px solid ${t.vars ? t.vars.palette.primary.main : t.palette.primary.main}`,
          outlineOffset: 2,
        },
      }),
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: { defaultProps: { disableElevation: true } },
  },
})

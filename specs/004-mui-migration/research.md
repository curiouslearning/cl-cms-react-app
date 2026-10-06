# Research: MUI Migration

## R1. Which MUI

- **Decision**: `@mui/material` and `@mui/icons-material` 9.4.0 (`npm view @mui/material version` on 2026-10-06), with
  the default Emotion engine (`@emotion/react` 11.14.0, `@emotion/styled` 11.14.1).
- **React 19**: the 9.4.0 peer range is `react ^17 || ^18 || ^19`, `react-dom` the same.
- **Emotion vs Pigment CSS**: MUI's zero-runtime option (`@mui/material-pigment-css`) needs a build plugin for Vite and
  a matching Jest transform, and is not the default. It would save Emotion's runtime (about 10 kB gzip) but adds
  build complexity and a second styling model for tests. Rejected for now; revisit only if the budget forces it.

## R2. Bundle feasibility (measured before migrating)

Baseline entry chunk on `main`: 457.4 kB raw, **143.4 kB gzip** (budget 150).

Attribution of the baseline entry from its source map (gzip of each group on its own, so the sum overestimates):
react-dom 64.3, react-router 29.7, tailwind-merge 8.5, the mock data layer 7.9, publish feature 4.1, HTTP client 4.4,
Radix and its helpers (dialog, dismissable layer, focus scope, presence, slot, remove-scroll, aria-hidden, …) ≈ 15,
class-variance-authority and clsx 0.6.

Cost of MUI in the entry (probes adding imports to the current entry, then reverted):

| MUI set in the entry | Entry gzip | Added |
| -------------------- | ---------- | ----- |
| styles (`ThemeProvider`, `createTheme`), `CssBaseline`, `Typography`, `Box` | 176.3 | +32.9 |
| + `Button`, `Stack`, `Paper` | 185.7 | +42.3 |
| + `Dialog` (+ title/content/actions), `Alert` | 196.4 | +53.0 |
| + table, inputs, chip, link, app bar (sections) | 207.0 | +63.6 |

**Conclusion**: a straight swap lands near 175–185 kB. To fit 150 the entry must shed what it doesn't need at
start-up:

1. Remove Tailwind's runtime helpers and Radix (≈ 20 kB measured above, less once compressed together).
2. Load the data layer (mock or HTTP client) with a dynamic import chosen at start-up (≈ 10 kB).
3. Make the Publish page lazy like the other sections; the banner stays (≈ 3 kB).
4. Keep MUI in the entry to the shell's needs (styles, baseline, Typography, Box/Stack, Button, Paper); load the
   modal dialogs (confirmation) on demand; tables, inputs and chips stay in section chunks.

Estimated result 145–155 kB: feasible but tight. It is measured after every task that changes the entry; if the
final figure is over 150, the work stops and reports the sizes and options (FR-007).

## R3. Dark mode

- **Decision**: `createTheme({ cssVariables: { colorSchemeSelector: 'media' }, colorSchemes: { light, dark } })`
  with `ThemeProvider`: MUI emits both palettes as CSS variables and switches with `prefers-color-scheme`, with no
  JavaScript flash. `CssBaseline` with `enableColorScheme` sets `color-scheme` for native controls.
- The old `.dark` class was never applied, so dark mode is new behavior for users whose OS prefers dark.

## R4. Colors (from `src/index.css`, OKLCH converted to sRGB hex)

| Token | Light | Dark |
| ----- | ----- | ---- |
| background / paper (card) | `#ffffff` / `#ffffff` | `#0a0a0a` / `#171717` |
| text / secondary text | `#0a0a0a` / `#737373` | `#fafafa` / `#a1a1a1` |
| primary / on primary | `#171717` / `#fafafa` | `#e5e5e5` / `#171717` |
| error (destructive) | `#e7000b` | `#ff6467` |
| success | `#007e46` (oklch 0.52 0.13 155) | `#43c07a` (oklch 0.72 0.15 155) |
| warning | `#8e5400` (oklch 0.5 0.12 70) | `#edb345` (oklch 0.8 0.14 80) |
| divider | `#e5e5e5` | `rgba(255,255,255,0.1)` |
| focus ring | `#a1a1a1` | `#737373` |

Some do not reach 4.5:1 as text (light secondary text `#737373` on white is 4.74 — passes; light error `#e7000b` on
white ≈ 4.6). Each pair is checked by `theme.spec.tsx` with the WCAG formula; any color that fails is darkened (light)
or lightened (dark) minimally until it passes, and the change is recorded in the theme with its ratio.

**Update (T033, after the browser QA run):** the check now covers every surface text sits on, not only page and
paper: `action.hover` and `action.selected` over each, and raised Paper (its elevation overlay is turned off). To
pass, light secondary text became `#6d6d6d` and light error `#dd000a`; the action tints are 0.04 / 0.06 (light) and
0.05 / 0.10 (dark) instead of MUI's 0.04 / 0.08 and 0.08 / 0.16.

## R5. Accessibility checks

- `jest-axe` 11.0.0 (MIT; axe-core 4.12) with `toHaveNoViolations`. jest-axe turns `color-contrast` off because jsdom
  has no layout or computed colors; contrast is covered by R4's test instead. No other rule is disabled.
- One spec, `src/app/a11y.spec.tsx`, renders the whole app per route and role (and with each dialog open) and runs
  axe on `document.body` (dialogs render in portals).

## R6. Mapping of the shared primitives

| Old (`src/shared/ui`) | MUI | Notes |
| --------------------- | --- | ----- |
| `Button` (variants, `asChild`) | `Button` (`contained`/`outlined`/`text`, `color="error"`) | `asChild` → MUI `component` + the child's props |
| `Badge` | `Chip` (`size="small"`) | success/warning/error/outline variants |
| `Card`, `CardTitle`, `CardDescription` | `Paper` `component="section"` (outlined), `Typography` | keeps `aria-label`/`aria-labelledby` |
| `Input`, `Textarea`, `NativeSelect`, `Label` | `OutlinedInput` (`inputRef`), `OutlinedInput multiline`, `NativeSelect`, `FormLabel` | ids and refs reach the native element |
| `Table…` | `Table…` | same names kept |
| `Dialog…` (Radix) | `Dialog`, `DialogTitle`, `DialogContent`, `DialogActions` | MUI restores focus to the opener |
| `AlertDialog…`, `ConfirmProvider` | `Dialog` with `role="alertdialog"` on the paper, Cancel autofocused, backdrop clicks ignored | |
| `ToastProvider` | polite `role="status"` region with MUI `Paper` items | Snackbar would announce as `alert` |
| `PageHeader`, `LoadState` | `Typography` | |
| `lucide-react` icons | `@mui/icons-material` per-icon imports | Edit, Play, arrows, Close |

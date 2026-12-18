# Implementation Plan: The Curious Learning design system in the web app

**Branch**: `112-design-system` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/112-design-system/spec.md`

## Summary

Replace the theme's palettes, type and shape with the Curious Learning design (light from the canvas, dark derived
from it), self-host Jost, Fira Sans and JetBrains Mono through `@fontsource`, restyle the shell (sidebar, drawer, user
card, top bar) to the canvas's light menu using the general tokens, and add an "Appearance" select in the top bar
(MUI's `useColorScheme`: system, light, dark, stored in local storage). `theme.spec.tsx` keeps every contrast pair,
adds the menu's surfaces, and pins the new values; `fonts.spec.ts` changes from "no web font" to "self-hosted fonts
only". The four living documents, `AGENTS.md`, `README.md` and `CHANGELOG.md` follow.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI 9.4 (`ThemeProvider` with CSS variables, `useColorScheme`); new: `@fontsource/jost`,
`@fontsource/fira-sans`, `@fontsource/jetbrains-mono` 5.3.1 (see Dependencies)

**Storage**: the browser's local storage, MUI's keys (`mui-mode`, `mui-color-scheme-light`/`-dark`)

**Testing**: Jest + Testing Library + jest-axe; contrast with MUI's `getContrastRatio` in `theme.spec.tsx`

**Target Platform**: the web app (modern browsers)

**Project Type**: web application

**Performance Goals**: initial JS within 150 kB gzip (fonts are CSS and woff2 assets, not JS)

**Constraints**: every colour in the theme (constitution V); WCAG AA in both schemes (VI); no request to another host
for fonts; no inline script (none is needed: MUI reads the stored choice synchronously on its first render)

**Scale/Scope**: `src/app/theme.ts`, `src/app/App.tsx`, `src/main.tsx`, `index.html`, `src/app/layout/*`, a new
`ColorSchemeSelect.tsx`, their specs, `fonts.spec.ts`, `docs.spec.ts`; documents

## Design decisions

1. **Colour-scheme selector `data-mui-color-scheme`** (was `media`): MUI puts the light variables on `:root` and the dark ones on
   `[data-mui-color-scheme="dark"]`, and sets the attribute on `<html>` from the mode ("system" follows
   `prefers-color-scheme` through `matchMedia`, live). `ThemeProvider noSsr` makes the first render use the stored mode,
   so `useColorScheme().mode` is defined at once for the select, and the attribute is set in a layout effect, before
   the first paint. The boot placeholder in `index.html` (before any script) keeps its own `prefers-color-scheme`
   media rule.
2. **The switch is a native select** (`NativeSelect` from `src/shared/ui`, compact, with a `Label`), next to the
   language picker in `TopBar`, the same pattern as `LanguageSelector`: keyboard and screen-reader behaviour for free.
   It lives in `src/app/layout/ColorSchemeSelect.tsx` (the shell, loaded on demand).
3. **No sidebar palette**: the sidebar uses `background.paper`, `divider`, `text.*`, `selectedRow`, `primary.*`, and
   the user card `background.default`; its separate focus ring goes and the global ring applies. Every one of these
   pairs is already a row of `theme.spec.tsx` (primary on `selectedRow`, text on page and paper, the ring on every
   surface; the avatar's initials are `primary.contrastText` on `primary.main`, the filled-primary row).
4. **Fonts imported in `src/main.tsx`** (`@fontsource/<family>/<weight>.css`): Vite bundles the CSS and woff2 files
   under `/assets/`; `main.tsx` is the only module not loaded by Jest, so no CSS stub is needed (the styling spec
   forbids one). Each file declares `font-display: swap` and `unicode-range`, so a browser downloads only the subsets
   the page uses.
5. **Typography**: `fontFamily` the Fira Sans stack; h1 to h3 the Jost stack; `mono` the JetBrains Mono stack; h1
   `2.25rem`/`2.625rem`/700, h2 `1.125rem`/700; body sizes unchanged (the canvas uses 13 to 15px). `shape.cardRadius`
   16.
6. **Outlined buttons** take `outline` = border-strong, as the canvas; a white background on outlined and text-free
   buttons is not forced (they sit on paper).

## Dependencies (Principle IX, AGENTS.md §2)

| Library | Version | Problem solved | Alternatives considered (incl. DIY / existing deps) | Runtime or dev | Size (gzip) | License |
| ------- | ------- | -------------- | --------------------------------------------------- | -------------- | ----------- | ------- |
| `@fontsource/jost` | 5.3.1 | The design's heading face, self-hosted with `@font-face` rules and woff2 files Vite bundles | Google Fonts (a third-party request: ruled out by the decision of 16 Dec); copying woff2 files by hand into `public/` (no update path, files fetched outside npm, which this work may not do); system faces only (not the design) | Runtime (CSS and font assets; 0 kB JS) | CSS about 1 kB per weight; woff2 about 15–25 kB per subset and weight, downloaded only when used | OFL-1.1 (font); package files MIT |
| `@fontsource/fira-sans` | 5.3.1 | The design's body face | as above | Runtime (0 kB JS) | as above | OFL-1.1 |
| `@fontsource/jetbrains-mono` | 5.3.1 | The design's mono face (ids, codes) | as above; keeping the system mono (the canvas uses JetBrains Mono) | Runtime (0 kB JS) | as above | OFL-1.1 |

The checklist's licence line lists MIT, Apache-2.0, BSD and ISC for code. The fonts are under the SIL Open Font
License 1.1, which allows bundling and redistributing the fonts with any software, commercial or not, as long as the
fonts are not sold on their own; the issue records the decision to self-host these OFL fonts (16 Dec 2026). The
packages are maintained by Fontsource (weekly releases), have no `npm audit` advisory, and carry no JavaScript. No
row of the constitution's Technology Stack table changes, so no amendment.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
|---|---|
| I. Strict Type Safety | The theme's module augmentation drops `SidebarColors`; the select's value is a union (`'system' \| 'light' \| 'dark'`), parsed, never cast. Pass |
| II. Feature-Driven Architecture | Shell code in `src/app/layout/`; the shared `NativeSelect` and `Label` reused. Pass |
| III. Behavior-Focused Testing | Each task's specs first, seen red (new values, new tokens, the switch), then green; removed sidebar tokens take their assertions with them. Pass |
| IV. Green Build & Tests | Fast mode per commit (the user's instruction), `CI=true npm run verify` once before the pull request. Pass |
| V. Component-Driven UI | Every colour, font and radius stays in `theme.ts`; the shell uses palette paths only. Pass |
| VI. Accessibility First | Every contrast pair kept and the dark ones checked; a single 2px ring at offset 2 on every surface; the switch is a labelled native select; axe on every URL. Pass |
| VII. Simplicity & Performance | One fewer palette (sidebar); no new JS dependency; the switch in the lazily loaded shell. Pass |
| VIII. Spec-Driven Development | This folder; one commit per task; independent review before merge. Pass |
| IX. Dependency Discipline | Three font packages, justified above; recorded in `CHANGELOG.md`. Pass |

Re-checked after design: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/112-design-system/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── test-plan.md        # last task, after the full verify
```

No `research.md`, `data-model.md` or `contracts/`: the values are the design's and are recorded in the spec's
clarifications; no API change.

### Source Code (repository root)

```text
src/main.tsx                         # the font imports
src/app/theme.ts, theme.spec.tsx     # palettes, type, shape, selector
src/app/fonts.spec.ts                # self-hosted fonts only
src/app/App.tsx, App.spec.tsx        # ThemeProvider noSsr
index.html, src/app/indexHtml.spec.ts
src/app/layout/SideNav.tsx, SidebarUserCard.tsx, TopBar.tsx, ColorSchemeSelect.tsx (+ specs)
src/app/focus.spec.tsx               # one ring everywhere
package.json, package-lock.json      # the three @fontsource packages
AGENTS.md, README.md, src/app/docs.spec.ts
docs/specs/UISPEC.md, DEVSPEC.md, TESTSPEC.md, PRD.md (trace line), CHANGELOG.md
```

**Structure Decision**: one new component (`ColorSchemeSelect.tsx`) in the shell's folder.

## Complexity Tracking

None.

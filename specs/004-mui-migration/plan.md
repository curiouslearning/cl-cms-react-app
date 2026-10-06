# Implementation Plan: MUI Migration with Verified Accessibility

**Branch**: `004-mui-migration` | **Date**: 2026-10-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-mui-migration/spec.md`

## Summary

Swap the look-and-feel layer from shadcn/ui + Radix + Tailwind to MUI 9 with Emotion, in an order that keeps every
commit green:

1. **Foundation**: add MUI and `jest-axe`; build the theme (`src/app/theme.ts`: light and dark color schemes as CSS
   variables switched by `prefers-color-scheme`, semantic success/warning, a visible high-contrast focus style) with
   a contrast test; wire `ThemeProvider` + `CssBaseline` into the app and the test providers; add `toHaveNoViolations`.
2. **Budget work early** (research §R2): load the data layer (mock or HTTP) with a dynamic import at start-up; make
   the Publish page lazy.
3. **Shared primitives, one task each, behind the same exports**, so pages keep compiling: Button, Badge/Card/Page,
   form controls, Table, toasts, dialogs and confirmations (Radix goes away here).
4. **Pages, one feature per task**: Tailwind classes become MUI layout components and `sx`; `lucide-react` icons become
   `@mui/icons-material` per-icon imports.
5. **Accessibility checks**: one `jest-axe` spec for every route, role and dialog.
6. **Removal**: Tailwind, its Vite plugin, `tw-animate-css`, `components.json`, `cn()`, `clsx`, `tailwind-merge`,
   `class-variance-authority`, `lucide-react`, all `@radix-ui/*`; `src/index.css` shrinks to nothing or is deleted.
7. **Measure** the entry chunk; if over 150 kB gzip, stop and report (FR-007).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), React 19.2

**Primary Dependencies**: `@mui/material` 9.4.0, `@mui/icons-material` 9.4.0, `@emotion/react` 11.14.0,
`@emotion/styled` 11.14.1 (runtime); `jest-axe` 11.0.0, `@types/jest-axe` 3.5.9 (dev). Removed at the end: see
Summary step 6.

**Testing**: Jest + jsdom, React Testing Library, user-event, jest-dom, jest-axe.

**Target Platform**: evergreen desktop browsers; light and dark OS preference.

**Performance Goals**: entry chunk ≤ 150 kB gzip (baseline 143.4 kB); sections stay lazy.

**Constraints**: no behavior change (FR-002); every commit green; tests keep their assertions.

**Scale/Scope**: 13 shared primitives, about 35 component files, 9 features.

### New dependencies (Constitution IX; the stack change itself is constitution v4.0.0)

| Library | Version | Problem solved | Alternatives considered (incl. DIY / existing deps) | Runtime or dev | Size (gzip) | License |
| ------- | ------- | -------------- | --------------------------------------------------- | -------------- | ----------- | ------- |
| `@mui/material` | 9.4.0 | Accessible component library and theming (the user's choice) | keep shadcn/ui (rejected by the user); MUI Base / Joy (less complete) | runtime | ~33 kB core in the entry (styles, baseline, Typography, Box), ~+10 per heavier component (research §R2) | MIT |
| `@emotion/react`, `@emotion/styled` | 11.14 | MUI's default styling engine (peer dependency) | Pigment CSS (needs a build plugin and a Jest transform; research §R1) | runtime | included above | MIT |
| `@mui/icons-material` | 9.4.0 | Icons, imported one by one (tree-shaken) | keep `lucide-react` (a second icon set next to MUI); inline SVG (more code to keep) | runtime | < 1 kB per icon | MIT |
| `jest-axe` | 11.0.0 | Automated WCAG checks in Jest (axe-core 4.12) | `@axe-core/react` (runtime, console only); Playwright + axe (a browser toolchain) | dev | n/a | MIT |
| `@types/jest-axe` | 3.5.9 | Types for the matcher | none | dev | n/a | MIT |

`npm audit`: no advisories in the new packages. Two pre-existing dev-only advisories (`source-map-js` via
`@tailwindcss/node`/`postcss`, `sprintf-js` via `babel-jest`'s coverage chain) are unrelated; the first one's
Tailwind path goes away with Tailwind.

## Constitution Check (v4.0.0)

| Principle | Status | How |
| --------- | ------ | --- |
| I. Strict types | ✅ | MUI is typed; wrapper props stay typed; no `any`. |
| II. Feature-driven | ✅ | Theme in `src/app`, primitives in `shared/ui`, pages stay in their features. |
| III. Colocated specs | ✅ | `theme.spec.tsx` next to the theme; `a11y.spec.tsx` next to `App` (cross-cutting); existing specs kept. |
| IV. Green build | ✅ | `npm run verify` before every commit. |
| V. Component-driven UI (MUI) | ✅ | MUI + theme only; Tailwind removed at the end; per-component imports. |
| VI. Accessibility | ✅ | axe for every route and dialog; theme contrast test; focus style in the theme. |
| VII. Simplicity & performance | ⚠️ watch | The 150 kB budget is tight (research §R2); measured each task; stop and report if over. |
| VIII. Spec-driven | ✅ | Full flow, one commit per task. |
| IX. Dependencies | ✅ | Table above; removals listed; no dead dependencies at the end. |

## Project Structure

```text
specs/004-mui-migration/  plan.md research.md spec.md tasks.md test-plan.md checklists/requirements.md
src/app/theme.ts (+ theme.spec.tsx)          # palette light/dark, focus style, component defaults
src/app/App.tsx                             # ThemeProvider + CssBaseline
src/app/a11y.spec.tsx                       # axe per route, role and dialog
src/main.tsx                                # boots with a lazily loaded data layer
src/shared/api/createApi.ts                 # async factory (dynamic import of mock or HTTP)
src/shared/ui/*.tsx                         # MUI-based primitives (same exports)
src/test/setup.ts, providers.tsx            # jest-axe matcher, theme in tests
src/features/**/components/*.tsx            # Tailwind classes → MUI + sx
```

## Complexity Tracking

| Risk | Mitigation |
| ---- | ---------- |
| Entry budget (Principle VII) | Budget tasks first; measure; stop and report if over 150 kB. |

## Dependency added after the browser QA runs (T048)

**`playwright-core` 1.63 (dev only, Apache-2.0)** for `npm run smoke:prod`. The production bundle once crashed on first
render (a chunk cycle, T040) while lint, typecheck, 1296 jsdom tests, the build and the size gate all passed: only a
real browser running the built files shows that class of failure. `playwright-core` drives the browser already
installed (Edge or Chrome) and downloads none, unlike `playwright` / `@playwright/test`; it adds no runtime code.
Alternatives: a hand-written Chrome DevTools Protocol client (more code to own), or Puppeteer (also downloads a
browser by default). The check is optional, not a `verify` gate, because it needs a desktop browser; the QA agent and
developers run it before handing a build over.

# Test Plan: The Curious Learning design system in the web app

**Feature**: `specs/112-design-system/` | **Branch**: `112-design-system` | **Date**: 2026-12-16
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for review

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the design's light palette, type scale, card radius and the self-hosted fonts (Fira Sans, Jost, JetBrains Mono).
- US2: the dark scheme derived from the design, at WCAG AA on every surface.
- US3: the shell as on the canvas: the light menu, the text brand block, the account card, the drawer, the top bar.
- US4: the "Appearance" select in the top bar: system by default, Light, Dark, kept on the device.

### Out of scope

- The Curious Learning logo: its file is not in the repository (the canvas's asset could not be exported as a file);
  the name stands in for it as text (spec, Clarifications). A follow-up adds the file.
- Page-level layouts of the canvas beyond the shared tokens and building blocks (each page keeps its structure).
- The API: no change.

## 2. Test Approach

| Level                      | Tooling                                          | Location                                         |
| -------------------------- | ------------------------------------------------ | ------------------------------------------------ |
| Theme values and contrast  | Jest, MUI `getContrastRatio` over every pair     | `src/app/theme.spec.tsx`                         |
| Fonts                      | Jest reading the theme, `src/main.tsx`, `package.json` and every source file | `src/app/fonts.spec.ts` |
| Shell and switch           | Jest + Testing Library + jest-axe, computed styles | `src/app/layout/*.spec.tsx`, `src/app/focus.spec.tsx`, `src/app/App.spec.tsx` |
| Accessibility, every URL   | jest-axe on the 23 URLs per role, dialogs, drawer | `src/app/a11y.spec.tsx`                        |
| Static analysis            | `tsc -b` (strict), oxlint                        | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, `scripts/initial-js.mjs`  | `npm run build`, `npm run size`                  |
| Manual / exploratory       | The mock in a browser (see §5)                   | `npx vite --host 127.0.0.1 --port 5721`          |

**Environments**: Node 22 on the host (macOS), jsdom (automated); Chromium in the Claude Code browser pane (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | The light palette is the design's (canvas where it differs from the tokens) | `theme.spec.tsx` → "uses the Curious Learning design in the light scheme (spec 112, US1)" | `src/app/theme.ts` | ✅ Pass |
| US1 | h1 36px/42px/700, h2 18px/700, cards 16px | `theme.spec.tsx` → "sets the page title (h1) to 36px / 42px / 700 …", "draws outlined Paper with the card radius (16px, the canvas) …"; `card`, `section-card`, `list-detail` specs | `src/app/theme.ts` | ✅ Pass |
| US1 | Text in Fira Sans, h1 to h3 in Jost, ids in JetBrains Mono, with fallbacks | `fonts.spec.ts` → "sets Fira Sans …", "sets Jost with its fallbacks for %s" (h1, h2, h3), "offers a mono typography variant in JetBrains Mono …" | `src/app/theme.ts` | ✅ Pass |
| US1 | Fonts are self-hosted; no font host | `fonts.spec.ts` → "loads the weights …", "depends on the three font packages", "%s asks no font host and declares no font of its own" | `src/main.tsx`, `package.json` | ✅ Pass; in a browser every resource came from the app's origin (§5) |
| US2 | The dark scheme is the derived palette | `theme.spec.tsx` → "derives the dark scheme from the design …" | `src/app/theme.ts` | ✅ Pass |
| US1, US2 | Every text colour ≥ 4.5:1 on every surface; ring and field borders ≥ 3:1; both schemes | `theme.spec.tsx` → the contrast `it.each` over `pairs('light')` and `pairs('dark')` | `src/app/theme.ts` | ✅ Pass |
| US3 | The menu on paper with a right border, Jost group labels | `SideNav.spec.tsx` → "is a white panel with a right border …", "labels the groups in the heading face …" | `src/app/layout/SideNav.tsx` | ✅ Pass |
| US3 | The current item: `selectedRow`, magenta text and icon, 3px bar, bold | `SideNav.spec.tsx` → "gives the current item a non-colour cue …", "draws the current item on the selected tint …" | `SideNav.tsx` | ✅ Pass |
| US3 | The brand block as text | `SideNav.spec.tsx` → "shows the brand block as text …" | `SideNav.tsx` | ✅ Pass |
| US3 | Account card on the page colour, magenta initials, outlined "Sign out" | `SidebarUserCard.spec.tsx` → "sits on the page colour …", "draws the initials on a magenta circle …" | `SidebarUserCard.tsx` | ✅ Pass |
| US3 | The drawer on paper | `NavDrawer.spec.tsx` → "is the light menu of the design, on paper (spec 112, US3)" | `src/app/theme.ts` (drawer override) | ✅ Pass |
| US3 | One focus ring everywhere | `focus.spec.tsx` → the 9 pages; `theme.spec.tsx` → "has no palette of its own for the menu …" | `theme.ts`, `SideNav.tsx` | ✅ Pass |
| US3 | The bold current crumb | `TopBar.spec.tsx` → "is the page banner with a breadcrumb nav …" | `TopBar.tsx` | ✅ Pass |
| US4 | Three choices, system by default | `ColorSchemeSelect.spec.tsx` → "offers \"Match the system\", \"Light\" and \"Dark\" …" | `ColorSchemeSelect.tsx` | ✅ Pass |
| US4 | A choice applies at once and is stored | "switches to dark at once and remembers it on this device" | `ColorSchemeSelect.tsx`, `theme.ts` | ✅ Pass |
| US4 | A stored choice applies from the first render | "shows and applies a stored choice from the first render"; in a browser, Light survived a reload (§5) | `App.tsx` (`noSsr`) | ✅ Pass |
| US4 | On every signed-in page | "is in the top bar on every page …" (`/library`); `TopBar.spec.tsx` → "holds the language picker, the Appearance select and no search" | `TopBar.tsx` | ✅ Pass |
| US1 | Mono shows no coding ligatures (review) | `fonts.spec.ts` → "turns JetBrains Mono’s coding ligatures off …" | `src/app/theme.ts` | ✅ Pass |
| US1 | Exactly the expected weights, imported in `src/main.tsx` only (review) | `fonts.spec.ts` → "loads exactly the weights …", "loads fonts nowhere else …" | `src/main.tsx` | ✅ Pass |
| US1 | Font files are never inlined into the start-up stylesheet (review) | `inlineAsset.spec.ts` → "never inlines the font file %s …", "is the build’s inline rule"; `npm run size` fails on a `data:font/` URL | `src/build/inlineAsset.ts`, `vite.config.ts` | ✅ Pass |
| US1, US2 | The pairs the review found unasserted: `primary.dark` text, outline 3:1, secondary button, status labels on page and selected row, the dimmed busy button | `theme.spec.tsx` → the contrast `it.each` | `src/app/theme.ts` | ✅ Pass |
| US4 | The start-up failure page applies a stored dark choice on its first render (review) | `RouteErrorPage.spec.tsx` → "applies a stored dark choice on its first render …" | `RouteErrorPage.tsx` (`noSsr`) | ✅ Pass |
| US4 | "Match the system" follows a dark operating system (review) | `ColorSchemeSelect.spec.tsx` → "follows an operating system in dark mode …" | `ColorSchemeSelect.tsx` | ✅ Pass |
| FR-011 | Zero axe violations | `ColorSchemeSelect.spec.tsx` → "has no accessibility violations"; `a11y.spec.tsx` (all URLs, every role) | | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| An unknown stored value | "reads an unknown stored value as \"Match the system\" and puts that back" | ✅ |
| Storage refuses to write | "still switches for the visit when the device refuses to store the choice" | ✅ |
| Storage refuses to read | "shows \"Match the system\", and still switches, when the device refuses to read the stored choice" | ✅ |
| A font file small enough for Vite to inline | `inlineAsset.spec.ts`; `npm run size` over the built CSS | ✅ |
| Text in the mono face set in italic, which has no face loaded | `PreviewDialog.spec.tsx` (the console's waiting line is upright) | ✅ |
| A font host or a hand-written `@font-face` sneaks in | "%s asks no font host and declares no font of its own" over `index.html` and every source file | ✅ |
| The boot placeholder before any script | `indexHtml.spec.ts` (its colours, from the palettes, ≥ 4.5:1 in both schemes) | ✅ |
| A colour outside the theme | `styling.spec.ts` (no hex outside `theme.ts`) | ✅ |

## 5. Manual & Exploratory Checklist

Run on the mock (`npx vite --host 127.0.0.1 --port 5721`), signed in as admin, in the Claude Code browser pane
(Chromium), on 2026-12-16:

- [x] The OS is dark: the app opened dark with "Match the system"; the menu, the current item and the account card
  read as on the canvas, in the derived colours.
- [x] "Light" applied at once; after a reload the page stayed light (`data-mui-color-scheme="light"`, `mui-mode` =
  `light`).
- [x] Fonts: Jost 700, Fira Sans 400 to 700 and JetBrains Mono 400 loaded; every resource of the page came from
  `127.0.0.1:5721`.
- [ ] A screen reader, Firefox and Safari, a 360px phone, and "Match the system" following a live OS change: not run.
- [ ] Whether a reload shows a flash of the other scheme: not measured (it looked steady).

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` on the host (macOS, Node 22), 2026-12-16, after the review's last code and document commit
(T023, `0245231`; TESTSPEC section 7):

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint: no warnings, no errors |
| typecheck   | ✅      |       |
| test        | ✅ 5541/5541 tests passed, 246/246 suites | First run 5457 in 245 (`develop`: 5461 in 244). The review adds 84: 66 contrast rows, 7 in `inlineAsset.spec.ts`, 5 new cases, 6 per-file scans |
| build       | ✅      | 46 woff2 and 46 woff files from the three packages, none inlined; the start-up stylesheet is 15.69 kB, 1.74 kB gzip; a browser fetches only the woff2 of the scripts a page uses |
| size        | ✅ 138.29 kB gzip initial JS (budget 150 kB) | `develop`: 138.34 kB; fonts are CSS and assets, not JS; no font inlined in any stylesheet |

### Coverage (`npm run test:coverage`, within `verify`)

| Scope        | Statements | Branches | Functions | Lines  |
| ------------ | ---------- | -------- | --------- | ------ |
| All files    | 94.33%     | 87.16%   | 96.74%    | 96.15% |

## 7. Known Gaps & Risks

- The logo: a text brand block until the file is added (follow-up).
- The font packages are OFL-1.1, a licence outside AGENTS.md's code list (MIT, Apache-2.0, BSD, ISC); the issue's
  decision of 16 Dec 2026 chose them. The plan records the justification.
- The start-up stylesheet is 15.69 kB, 1.74 kB gzip, with the fonts' `@font-face` rules; font files are never inlined
  into it (it was 15.08 kB gzip while six small subsets were inlined as base64). It is CSS, not in the JS budget.
- jsdom paints nothing: the faces' look and the first paint are checked by hand only (§5, TESTSPEC section 35).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | George Dzavashvili (with Claude Code) | 2026-12-16 | Ready for review |
| Reviewer  | Independent review (a separate agent, started by the coordinating session) | | |
| Reviewer  | Person reviewing the pull request | | |

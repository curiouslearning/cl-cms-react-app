# Test Plan: MUI Migration

**Feature**: `specs/004-mui-migration/` | **Branch**: `004-mui-migration` | **Date**: 2026-10-06
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft — waiting on the user's budget decision (FR-007, §7) and a browser re-run by QA

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`). Updated
> after the browser QA run (`docs/qa/mui-migration-2026-10-06/report.md`) and its fixes T031–T037.

## 1. Scope

### In scope

- US1: every screen rebuilt with MUI and the CMS theme, with behavior, texts, roles and addresses unchanged; shadcn/ui,
  Radix, Tailwind and their helpers removed.
- US2: automated axe checks for every page (per role), the start-up and error screens, and every dialog.
- US3: keyboard and screen-reader behavior (focus return, `aria-disabled` with kept focus, polite toasts, visible
  focus).
- US4: light and dark palettes following the OS, with AA contrast on every surface text sits on.
- The start-up budget (FR-007): initial JS at most 150 kB gzip, as Vite reports it.

### Out of scope

- New product behavior (none in this spec). Defects D-1 and D-2 from the first browser run go to spec 005.
- Screen readers and browsers other than Edge (§5).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Behavior (components, pages, flows) | Jest + React Testing Library + user-event | `src/**/*.spec.tsx` beside each target |
| Accessibility rules | `jest-axe` 11 (axe-core 4.12) on the whole document | `src/app/a11y.spec.tsx` |
| Focus visibility | Real Tab presses, computed outline of each stop | `src/app/focus.spec.tsx` |
| Contrast | WCAG ratio of every theme text color on every surface used | `src/app/theme.spec.tsx` |
| Computed look | `getComputedStyle` (colors, fills, overflow), not MUI class names | `src/shared/ui/*.spec.tsx`, `src/test/style.tsx` |
| Stack and budget guards | Source scans; the static import graph from `src/main.tsx` | `src/app/styling.spec.ts`, `src/app/startup.spec.ts` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Build and budget | Vite production build; `scripts/initial-js.mjs` reads Vite's gzip sizes | `npm run build`, `npm run size` |
| Real browser | Edge + Playwright + axe with all rules (QA agent) | `docs/qa/mui-migration-2026-10-06/` |

**What jsdom can and can't show.** jsdom applies the style sheets' cascade, so computed colors, outlines and
transforms are real assertions; but it orders rules by position only (no specificity), caches computed styles until
the DOM changes, and does not paint. That is why axe's color rules are off in jsdom (`color-contrast`,
`link-in-text-block`) and contrast is checked on the theme; and why the first browser run found three problems the
jsdom suite missed (MUI-1 focus, MUI-2/3 contrast on tinted and raised surfaces). Each now has a jsdom test that fails
on the old code; a browser re-run confirms them.

**Environments**: Node 22.23, jsdom (automated); Microsoft Edge (QA browser run).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. Any flow of specs 001–003 behaves and reads the same on MUI | The full suite (78 files, 1164 tests), including every 001–003 spec; the browser happy path (34/34 steps identical) | all screens | ✅ Pass |
| US1 | 1. Screens are built from MUI and the theme | `styling.spec.ts` → "%s has no Tailwind classes, cn(), lucide icons or Radix", "%s passes MUI 9 color values to color props (T032)", "%s takes its colors from the theme, not hex literals (T037)" | all source files | ✅ Pass |
| US1 | 2. No shadcn/ui, Radix, Tailwind, cva, clsx, tailwind-merge, tw-animate-css or unused icon set remains | `styling.spec.ts` → "depends on none of the former styling packages", "%s is gone", "builds without the Tailwind plugin and tests without a CSS stub" | `package.json`, config | ✅ Pass |
| US2 | 1. Each route per role, plus sign-in, unavailable, not-found, not-authorized and error screens: zero violations | `a11y.spec.tsx` → "signed in as %s › %s" (7 routes × 3 roles), "the editor form at %s" (3), "User Management (admin)", "the not-authorized screen at %s for %s" (2), "the not-found screen", "the sign-in screen", "the server-unavailable screen", "the error screens › %s variant, %s" (4) | pages | ✅ Pass in jsdom; browser re-run pending (it found `color-contrast` on Inventory, fixed by T033) |
| US2 | 2. Each dialog open: zero violations | `a11y.spec.tsx` → "dialogs while open › version notes", "› a confirmation", "› the token reveal", "› the game preview" | dialogs | ✅ Pass in jsdom; browser re-run pending |
| US2 | 3. A disabled rule has its reason written next to it | `a11y.spec.tsx` header: only jest-axe's default `color-contrast` and `link-in-text-block` are off (jsdom can't paint), replaced by `theme.spec.tsx` | `a11y.spec.tsx` | ✅ Pass |
| US3 | 1. Focus returns to the opener when a dialog closes | `dialog.spec.tsx` → "returns focus to the control that opened it when closed with %s"; `confirm.spec.tsx` → "returns focus to the control that asked when %s", "… after confirming"; `App.spec.tsx` → "Keyboard-only main flows (US4)" | `dialog.tsx`, `confirm-dialog.tsx` | ✅ Pass (browser: ✅) |
| US3 | 2. Sign out / upload in flight: nothing happens, focus stays (`aria-disabled`) | `AppLayout.spec.tsx` → "sends one sign-out request however many times I press while it is in flight"; `UploadCards.spec.tsx` → "ignores presses while an upload is in flight, keeping focus on the button"; `button.spec.tsx` → "stays focusable when aria-disabled, unlike disabled" | `AppLayout.tsx`, `UploadCards.tsx`, `button.tsx` | ✅ Pass (browser: ✅) |
| US3 | 3. A toast is in a `role="status"` polite live region | `toaster.spec.tsx` → "announces messages in a polite status region", "shows each toast as a paper card inside the polite region, errors in the error color, never as an alert (T009)" | `toaster.tsx` | ✅ Pass (browser: ✅) |
| US3 | 4. A visible focus indicator on any focused control | `focus.spec.tsx` → "visible focus on every keyboard stop › %s as %s" (Languages, Inventory, a manifest, MCP tokens, User Management: every Tab stop's computed outline is the 2px primary ring); `theme.spec.tsx` → "%s: focus ring on %s reaches 3:1" | `theme.ts` | ✅ Pass in jsdom (was ❌ in the browser before T031); browser re-run pending |
| US4 | 1. Dark palette when the OS prefers dark, light otherwise | `theme.spec.tsx` → "defines both color schemes and switches them with the OS preference"; `App.spec.tsx` → "styles the app with the CMS theme, switching palettes with the OS color-scheme preference" | `theme.ts`, `App.tsx` | ✅ Pass (browser: ✅) |
| US4 | 2. Every theme text color ≥ 4.5:1 in light and dark | `theme.spec.tsx` → "%s: %s (%s on %s) reaches %d:1": text, secondary, primary, error, success, warning on page, paper, `action.hover` and `action.selected` over each; text on filled primary, error, success, warning; both schemes. "draws raised Paper (elevation %d) on the plain paper color, with no overlay" (6, 24). Computed colors: `layout.spec`, `card.spec`, `notice.spec`, `toaster.spec`, `TokensPage.spec` | `theme.ts` | ✅ Pass in jsdom (browser found 4.34:1 before T033); browser re-run pending |
| FR-007 | Initial JS ≤ 150 kB gzip | `npm run size`: **151.31 kB** (Vite's sizes); `startup.spec.ts` → "follows the real start-up import graph", "%s imports no screen-specific MUI component" | start-up graph | ❌ 1.31 kB over: user decision (§7) |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| A test broke only because the DOM changed: fix the query, not the assertion | Badge `title` read with `.closest('[title]')` (`ManifestListPage.spec`, `LanguageChecklist.spec`); confirmations are lazy, so `findByRole('alertdialog')` (inventory, languages, manifests, tokens, upload, users specs); console line level read from `data-level` (`PreviewDialog.spec`) | ✅ |
| Tests asserted MUI class names (Principle III) | T037: `button`, `badge`, `card`, `confirm`, `dialog`, `input`, `layout`, `native-select`, `notice`, `page`, `table`, `textarea`, `toaster` specs now assert roles, attributes and computed styles | ✅ |
| A Radix-only primitive API removed with its test | `dialog.spec` "lets the caller take over focus on close" (`onCloseAutoFocus`): its only user was `confirm.tsx`; covered by `confirm.spec` "returns focus to the control that asked…" | ✅ |
| A focus rule that exists but loses the cascade | `focus.spec.tsx` reads the computed outline (the T030 test only read the CSS text and passed while the bug was live) | ✅ |
| Text on tinted or raised surfaces | `theme.spec.tsx` composites `action.hover` / `action.selected` and checks raised Paper has no overlay | ✅ |
| Palette paths ignored by MUI 9 (`color="text.secondary"`) | Computed-color tests; `styling.spec` guard | ✅ |
| The confirmation code fails to download | `confirm.spec` → "keeps the app, answers no and says why when the confirmation code cannot load, then loads it on the next try" | ✅ |
| `<summary>` rows without a disclosure marker | `InventoryPage.spec` → "marks every engine and book as expandable with a chevron that turns when it opens" | ✅ |
| A new static import pulls a heavy component into start-up | `startup.spec.ts` follows the import graph (adding `@/shared/ui/dialog` to `AppLayout` fails it) | ✅ |
| axe violation found by the jsdom check | `nested-interactive`: the editor's orientation select inside `<summary>`, moved (T019) | ✅ |

## 5. Manual & Exploratory Checklist

- [x] Keyboard-only: focus return, `aria-disabled` with kept focus, polite toasts (QA Edge run)
- [ ] Visible focus ring on every stop, light and dark (re-run after T031)
- [ ] axe with `color-contrast` in a real browser: Inventory (light), dialogs and toasts (dark) (re-run after T033)
- [ ] Inventory books show the chevron and it turns when opened (re-run after T035)
- [ ] Screen reader (NVDA / Narrator) announces labels, toasts and the delivery banner
- [ ] Responsive layout at 360px, 768px and 1280px; Chrome, Firefox, Safari

## 6. Results

### Latest `npm run verify`

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 errors, 0 warnings |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 1164/1164 | 78 files: 38 axe checks, 5 focus walks, 96 contrast pairs |
| build | ✅ | `npm run size`: 151.31 kB initial JS, over the 150 kB budget (not a `verify` gate) |

### Bundle (gzip, Vite's build report for every figure)

| Chunk | Before (main, 5a1804d) | After |
| ----- | ---------------------- | ----- |
| Initial JS (entry + static imports) | 143.41 JS (one entry chunk) + 6.95 CSS | **151.31** JS: react 69.37, MUI core 37.44, entry 41.68, api 1.69, errors 0.43, format 0.34, runtime 0.36; no CSS |
| languages | 2.43 | 2.43 |
| inventory | 5.99 | 7.62 |
| manifests | 6.40 | 8.02 |
| upload | 3.39 | 3.56 |
| tokens | 2.96 | 5.86 |
| users | 1.63 | 1.71 |
| Publish page | in entry | 3.09 |
| sign-in page / delivery banner / confirmation | in entry | 1.00 / 0.93 / 0.68 |
| Shared lazy MUI chunks | lucide 1.48, dialog 1.05 | Dialog 7.41, OutlinedInput 5.97, Chip 2.86, NativeSelect 2.51, Table 2.30, dialog 2.22 |
| Mock API | in entry | 7.94 (mock mode only) |

### Coverage (`npm run test:coverage`)

Recorded at T023 (before the QA fixes): 94.73% statements, 87.02% branches, 96.99% functions, 96.74% lines. The QA
fixes add tests only around changed code.

## 7. Known Gaps & Risks

- **Budget (FR-007): 151.31 kB, 1.31 kB over.** The earlier "149.61 kB" came from Node's zlib, which reads about 1%
  lower than Vite's report; Vite's numbers are the measure now. The QA fixes added about 0.4 kB (the confirmation
  error boundary, the focus and contrast theme rules). Changing the budget, or making `npm run size` a `verify`
  gate, is the user's decision; the options are in the delivery report.
- **The browser run must be repeated** to confirm T031 (focus), T033 (contrast), T035 (chevron) in Edge.
- **Process notes for the reviewer**
  - The T017 commit's `Spec:` trailer reads `specs/004-mui-migration` instead of `…/tasks.md#T017`; left as is
    (commits are not rewritten).
  - Page tasks changed shared primitives: T017 added the `success` button variant; T018 added `compact` to
    `DialogTitle` and `visuallyHidden` to `DialogDescription`; T027 added `Notice`; T031–T033 changed the theme;
    T034 changed `ConfirmProvider`. Each change has its own tests in `src/shared/ui` or `src/app`.
  - The T030 test passed while focus was invisible in the browser; it was replaced in T031.
- Dev-only `npm audit` advisories remain: `source-map-js` (via Vite's `postcss`) and `sprintf-js` (via `babel-jest`).

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-10-06 | Fixes T031–T037 done; budget decision pending |
| QA | | | |
| Reviewer | | | |

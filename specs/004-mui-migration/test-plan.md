# Test Plan: MUI Migration

**Feature**: `specs/004-mui-migration/` | **Branch**: `004-mui-migration` | **Date**: 2026-10-06
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: every screen rebuilt with MUI and the CMS theme, with behavior, texts, roles and addresses unchanged; shadcn/ui,
  Radix, Tailwind and their helpers removed.
- US2: automated axe checks for every page (per role), the start-up and error screens, and every dialog.
- US3: keyboard and screen-reader behavior (focus return, `aria-disabled` with kept focus, polite toasts, visible
  focus).
- US4: light and dark palettes following the OS, with AA contrast.
- The start-up budget (FR-007): initial JS at most 150 kB gzip.

### Out of scope

- New product behavior (none in this spec).
- Color contrast measured in a real browser: jsdom can't paint, so contrast is checked on the theme's colors
  (`theme.spec.tsx`) and in the manual checklist (§5).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Behavior (components, pages, flows) | Jest + React Testing Library + user-event | `src/**/*.spec.tsx` beside each target |
| Accessibility | `jest-axe` 11 (axe-core 4.12) on the whole document | `src/app/a11y.spec.tsx` |
| Theme contrast | MUI `getContrastRatio` on the theme palettes | `src/app/theme.spec.tsx` |
| Stack and budget guards | Source scans | `src/app/styling.spec.ts`, `src/app/startup.spec.ts` |
| Shared primitives | Jest + RTL | `src/shared/ui/*.spec.tsx` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Build and budget | Vite production build; `scripts/initial-js.mjs` | `npm run build`, `npm run size` |
| Manual / exploratory | Browser + assistive tech (see §5) | n/a |

**Environments**: Node 22.23, jsdom (automated); latest Chrome, Firefox, Edge, Safari (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. Any flow of specs 001–003 behaves and reads the same on MUI | The full suite (77 files, 895 tests), including every 001–003 spec; no assertion weakened (§4 lists the query-only changes) | all screens | ✅ Pass |
| US1 | 1. Screens are built from MUI and the theme | `styling.spec.ts` → "%s has no Tailwind classes, cn(), lucide icons or Radix" (every `src/**/*.ts(x)`) | all source files | ✅ Pass |
| US1 | 2. No shadcn/ui, Radix, Tailwind, cva, clsx, tailwind-merge, tw-animate-css or unused icon set remains | `styling.spec.ts` → "depends on none of the former styling packages", "%s is gone" (`components.json`, `src/index.css`, `src/shared/lib/utils.ts`), "builds without the Tailwind plugin and tests without a CSS stub" | `package.json`, config | ✅ Pass |
| US2 | 1. Each route per role, plus sign-in, unavailable, not-found, not-authorized and error screens: zero violations | `a11y.spec.tsx` → "signed in as %s › %s" (7 routes × contributor, user, admin), "the editor form at %s" (3), "User Management (admin)", "the not-authorized screen at %s for %s" (2), "the not-found screen", "the sign-in screen", "the server-unavailable screen", "the error screens › %s variant, %s" (4) | pages | ✅ Pass |
| US2 | 2. Each dialog open: zero violations | `a11y.spec.tsx` → "dialogs while open › version notes", "› a confirmation", "› the token reveal", "› the game preview" | dialogs | ✅ Pass |
| US2 | 3. A disabled rule has its reason written next to it | `a11y.spec.tsx` header comment: only jest-axe's default `color-contrast` and `link-in-text-block` are off (jsdom can't paint), replaced by `theme.spec.tsx`; no other rule is disabled | `a11y.spec.tsx` | ✅ Pass |
| US3 | 1. Focus returns to the opener when a dialog closes | `dialog.spec.tsx` → "returns focus to the control that opened it when closed with %s"; `confirm.spec.tsx` → "returns focus to the control that asked when %s", "… after confirming"; `App.spec.tsx` → "Keyboard-only main flows (US4)" | `dialog.tsx`, `confirm-dialog.tsx` | ✅ Pass |
| US3 | 2. Sign out / upload in flight: nothing happens, focus stays (`aria-disabled`) | `AppLayout.spec.tsx` → "sends one sign-out request however many times I press while it is in flight"; `UploadCards.spec.tsx` → "ignores presses while an upload is in flight, keeping focus on the button"; `button.spec.tsx` → "stays focusable when aria-disabled, unlike disabled" | `AppLayout.tsx`, `UploadCards.tsx`, `button.tsx` | ✅ Pass |
| US3 | 3. A toast is in a `role="status"` polite live region | `toaster.spec.tsx` → "announces messages in a polite status region", "shows each toast as an MUI surface inside the polite region, errors in the error color, never as an alert (T009)" | `toaster.tsx` | ✅ Pass |
| US3 | 4. A visible focus indicator on any focused control | `App.spec.tsx` → "draws a visible focus outline in the primary color on whatever has keyboard focus (US3 scenario 4, T030)"; `theme.spec.tsx` → "%s: focus ring on %s … reaches 3:1" | `theme.ts` | ✅ Pass |
| US4 | 1. Dark palette when the OS prefers dark, light otherwise | `theme.spec.tsx` → "defines both color schemes and switches them with the OS preference"; `App.spec.tsx` → "styles the app with the CMS theme, switching palettes with the OS color-scheme preference" | `theme.ts`, `App.tsx` | ✅ Pass |
| US4 | 2. Every theme text color ≥ 4.5:1 in light and dark | `theme.spec.tsx` → "%s: %s (%s on %s) reaches %d:1" (text, secondary, primary, error, success, warning on background and paper; text on filled primary, error, success, warning; both schemes) | `theme.ts` | ✅ Pass |
| FR-007 | Initial JS ≤ 150 kB gzip | `npm run size` (149.61 kB); `startup.spec.ts` → "%s imports no screen-specific MUI component"; `features/auth/index.spec.ts`, `features/publish/index.spec.ts` (lazy sign-in, banner, Publish page) | start-up files | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| A test broke only because the DOM changed: fix the query, not the assertion | Badge `title` read with `.closest('[title]')` (`ManifestListPage.spec`, `LanguageChecklist.spec`); confirmations are lazy, so `findByRole('alertdialog')` replaces `getByRole` (inventory, languages, manifests, tokens, upload, users specs); console line level read from `data-level` instead of Tailwind classes (`PreviewDialog.spec`) | ✅ |
| A Radix-only primitive API removed with its test | `dialog.spec` "lets the caller take over focus on close" (`onCloseAutoFocus`): its only user was `confirm.tsx`; the confirmation dialog now returns focus itself, covered by `confirm.spec` "returns focus to the control that asked…" | ✅ |
| axe can't check color in jsdom | `theme.spec.tsx` contrast pairs; manual check §5 | ✅ |
| A violation found by axe | `nested-interactive`: the editor's orientation select inside `<summary>`; moved to the engine's content (T019); `a11y.spec` "signed in as user/admin › /inventory" | ✅ |
| Budget over after the migration | T021 measured 157.0 kB; T027 brought it to 149.61 kB; `startup.spec.ts` guards the start-up files | ✅ |
| The mock API loaded at start-up | `createApi.spec.ts` (async, dynamic import); `npm run size` lists no `createMockApi` chunk | ✅ |
| Controlled MUI inputs | `input.spec.tsx`, `textarea.spec.tsx`, `native-select.spec.tsx`: typed value reaches `onChange`, `id`/ARIA reach the native element, `ref` reaches it | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard-only navigation: every interactive element is reachable and operable, with a visible focus ring
- [ ] Screen reader announces labels, the toasts (politely) and the delivery banner's status (NVDA / VoiceOver)
- [ ] Color contrast meets WCAG 2.2 AA in a real browser, light and dark (OS setting)
- [ ] Responsive layout at 360px, 768px and 1280px widths (side nav, forms in one column on phones, preview dialog)
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)
- [ ] Every section per role (quickstart): screens and actions match spec 001, with the Material look

## 6. Results

### Latest `npm run verify`

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 895/895 | 77 files, including 38 axe checks |
| build | ✅ | initial JS 149.61 kB gzip (`npm run size`) |

### Bundle (gzip)

| Chunk | Before (main) | After |
| ----- | ------------- | ----- |
| Entry chunk | 143.41 kB (everything, incl. React and the mock) | 41.31 kB |
| Initial JS (entry + static imports) | 143.41 kB JS + 6.95 kB CSS | 149.61 kB JS (react 68.63, MUI core 37.20, entry 40.95, api 1.69, others 1.14); no CSS file |
| languages | 2.43 | 2.43 |
| inventory | 5.99 | 7.41 |
| manifests | 6.40 | 8.02 |
| upload | 3.39 | 3.55 |
| tokens | 2.96 | 5.85 |
| users | 1.63 | 1.70 |
| Publish page | in entry | 3.09 |
| sign-in page / delivery banner | in entry | 1.00 / 0.93 |
| Shared lazy MUI chunks | lucide 1.48, dialog 1.05 | Dialog 7.41, OutlinedInput 5.97, badge (Chip) 2.86, native-select 2.51, table 2.30, dialog 2.23, FormControlLabel 2.20, … |
| Mock API | in entry | 7.94 (mock mode only) |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/app/` | 97.8% | 95.1% | 100% | 97.1% |
| `src/shared/ui/` | 97.6% | 91.7% | 100% | 100% |
| `src/shared/api/` | 95.3% | 86.0% | 98.1% | 97.7% |
| `src/features/*` | auth 93.9 / 91.4 / 100 / 96.2 · inventory 94.6 / 83.2 / 96.9 / 94.6 · languages 98.8 / 96.3 / 100 / 100 · manifests 92.2 / 87.7 / 92.1 / 95.0 · preview 93.5 / 92.9 / 100 / 94.8 · publish 91.9 / 79.7 / 96.1 / 91.4 · tokens 91.3 / 82.4 / 90.0 / 95.8 · upload 95.2 / 90.3 / 94.3 / 99.0 · users 94.7 / 79.2 / 100 / 96.2 | | | |
| **Total** | 94.73% | 87.02% | 96.99% | 96.74% |

Spec 003 ended at 94.61 / 87.04 / 96.62 / 96.56.

## 7. Known Gaps & Risks

- **Budget margin is 0.39 kB.** Any new start-up code (or an MUI or React upgrade) may push initial JS over 150 kB.
  `npm run size` reports it, but it is not one of the constitution's four `verify` gates; making it one is a
  decision for the human (constitution MINOR amendment).
- **Contrast is checked on theme colors, not rendered pixels.** Text over translucent surfaces (`action.hover`
  backgrounds) is not computed; the manual checklist covers it.
- **Look changes** (intended, no behavior change): Material styling; toasts as small cards; notices as outlined
  boxes; the orientation selector moved into the engine's content; the delivery banner and sign-in page appear a
  moment after the frame on first load.
- Dev-only `npm audit` advisories remain: `source-map-js` (via Vite's `postcss`) and `sprintf-js` (via `babel-jest`).

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-10-06 | Ready for QA |
| QA | | | |
| Reviewer | | | |

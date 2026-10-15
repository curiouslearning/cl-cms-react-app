---
description: "Task list for the MUI migration"
---

# Tasks: MUI Migration with Verified Accessibility

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md)

**Tests**: Constitution III. New checks (theme contrast, axe, focus, live region) are written first and seen to fail
where they can fail. Existing specs keep their assertions; a query changes only if the DOM structure did.

## Format: `[ID] [P?] [Story] Description`

- **[Story]**: US1 (works as before), US2 (axe), US3 (keyboard and screen reader), US4 (themes)

---

## Phase 1: Foundation

- [X] T001 [US4] Add `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled` (runtime) and
  `jest-axe`, `@types/jest-axe` (dev); `src/app/theme.ts` with light/dark color schemes (CSS variables, media
  selector), success/warning, a visible focus style; `src/app/theme.spec.ts` checks every text color ≥ 4.5:1 and the
  focus color ≥ 3:1 in both schemes
- [X] T002 [US3] Wire `ThemeProvider` + `CssBaseline` into `App.tsx` and `src/test/providers.tsx`; register
  `toHaveNoViolations` in `src/test/setup.ts`; a test that the app follows `prefers-color-scheme`

## Phase 2: Entry budget

- [X] T003 Load the data layer lazily: `createApi()` becomes async and imports the mock or the HTTP client on demand;
  `main.tsx` boots after it; `createApi.spec.ts` updated
- [X] T004 Make the Publish page lazy (the delivery banner stays in the shell)

## Phase 3: Shared primitives (same exports)

- [X] T005 [US1] `Button` on MUI `Button` (variants, sizes, `asChild` via `component`), with `button.spec.tsx`
- [X] T006 [US1] `Badge` (Chip; the inventory's channel toggle becomes a button Badge), `Card`/`CardTitle`/`CardDescription`, `PageHeader`/`LoadState` on MUI
- [X] T007 [US1] `Input`, `Textarea`, `NativeSelect`, `Label` on MUI form controls (ids and refs reach the native
  element)
- [X] T008 [US1] `Table…` on MUI `Table…`
- [X] T009 [US3] Toasts: MUI `Paper` items in the polite `role="status"` region (test that a toast lands in it)
- [X] T010 [US3] `Dialog…` and the confirmation (`AlertDialog…`, `ConfirmProvider`) on MUI `Dialog`, focus return and
  `alertdialog` semantics kept; the confirmation dialog loads on demand; Radix imports gone

## Phase 4: Pages (Tailwind classes → MUI, lucide → MUI icons)

- [X] T011 [US1] App shell (with `src/app/styling.spec.ts`, which checks each migrated file for Tailwind classes,
  `cn()` and lucide icons, and the shared `RouterLink` in `src/shared/ui/link.tsx`): `AppLayout`, `SideNav` (visible focus on links), `NotFoundPage`, `RouteErrorPage`,
  `guards`, `ServerUnavailable`, `SignInPage`
- [X] T012 [US1] Languages (with the shared layout pieces in `src/shared/ui/layout.tsx`: Field, FieldGrid, Row,
  Muted, ErrorText, Code, VisuallyHidden)
- [X] T013 [US1] Inventory (`InventoryTree`, `ItemLine`, `PreviewThumb`, `ChannelButton`, `OrientationControl`,
  `NotesDialog`)
- [X] T014 [US1] Manifests (the checklist's checkboxes become MUI Checkbox in FormControlLabel)
- [X] T015 [US1] Upload
- [X] T016 [US1] Publish (`DeliveryBanner`, `PublishPage`)
- [X] T017 [US1] Tokens and Users
- [X] T018 [US1] Preview dialog

## Phase 5: Accessibility checks

- [X] T019 [US2] `src/app/a11y.spec.tsx`: axe on every route per role where it differs, the sign-in, unavailable,
  not-found, not-authorized and error screens, and each dialog open (notes, confirmation, token reveal, preview);
  fix any violation found

## Phase 6: Removal and polish

- [X] T020 [US1] Remove Tailwind (`tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `src/index.css`),
  `components.json`, `cn()` (`clsx`, `tailwind-merge`), `class-variance-authority`, `lucide-react` and every
  `@radix-ui/*`; check that nothing still references them
- [X] T021 Measure the entry and section chunks; if the entry is over 150 kB gzip, stop and report (FR-007)
- [X] T022 [P] Docs: README (stack, structure, adding components), quickstart
- [X] T023 Run `npm run verify` and `npm run test:coverage`; record the numbers. Verify green (77 suites, 894
  tests); coverage 94.73% statements, 87.02% branches, 96.99% functions, 96.74% lines (003: 94.61 / 87.04 / 96.62 /
  96.56); per folder in `test-plan.md`
- [X] T024 Update `CHANGELOG.md`
- [X] T025 Generate `specs/004-mui-migration/test-plan.md` (final task)

### Added during implementation

- [X] T026 Fix T003: the mock still loaded at start-up. Rolldown placed its CommonJS helpers in the mock chunk, and
  the `@/shared/api` barrel's re-export of `createMockApi` became a side-effect import, so the entry imported the mock
  chunk statically. React and the other CommonJS packages now share a `react` chunk (`vite.config.ts`), the barrel no
  longer re-exports the mock (tests import it from `@/shared/api/mock/createMockApi`), and budgets are measured as
  **initial JS**: the entry plus every chunk it imports statically
- [X] T027 Fix T021: initial JS measured 157.0 kB gzip, over the 150 kB budget. Build the start-up shell (app bar,
  sign-in and server-unavailable notices, in-app links) from the MUI core already in the initial chunks (`Box`,
  `Paper`, `Typography`) instead of `AppBar`, `Avatar`, `Alert` and `Link`; a `startup.spec.ts` guard keeps those out
  of the start-up files; measure again
- [X] T028 Make the budget check reproducible: `scripts/initial-js.mjs` (`npm run size`) measures initial JS from
  `dist/` and fails over 150 kB gzip; `npm run verify` runs it after the build
- [X] T029 Fix T028: `npm run verify` is the constitution's four gates (Principle IV); adding the size check to it
  is a governance change for the human to decide. `npm run size` stays a separate check, run after the build
- [X] T030 Fix T002: US3 scenario 4 (visible focus indicator) had no test of its own, only the focus color's
  contrast. `App.spec.tsx` now checks the rendered `*:focus-visible` outline in the primary color

### QA fixes (browser run `docs/qa/mui-migration-2026-10-06`)

- [X] T031 Fix T002/T030 (MUI-1): no visible focus ring on MUI buttons and links (`outline: 0` on ButtonBase beat
  the global `*:focus-visible`). The theme sets the ring on ButtonBase and Link focus-visible and on focused outlined
  fields. `src/app/focus.spec.tsx` tabs through five pages and checks the computed outline of every stop, replacing
  the T030 test that only checked the CSS text
- [X] T032 Fix T006–T018 (MUI-5): `color="text.secondary"` and `"success.main"` are ignored by MUI 9's
  `Typography`, so muted text showed in the body color and OK marks lost their green. Use `textSecondary` and
  `success`; computed-color tests (`layout.spec`, `TokensPage.spec`) and a `styling.spec` guard against palette paths
  in `color` props
- [X] T033 Fix T001 (MUI-2, MUI-3): light secondary text was 4.34:1 on `action.hover` (Inventory), and dark dialogs
  sat on MUI's elevation overlay (secondary 4.19:1, error 3.75:1). Light secondary `#6d6d6d`, light error
  `#dd000a`, lighter action tints in both schemes, and no Paper elevation overlay. `theme.spec.tsx` checks every text
  color on every surface used (page, paper, `action.hover` and `action.selected` over each) and the raised Paper's
  computed background
- [X] T034 Fix T010 (MUI-6): if the lazy confirmation dialog failed to download, the whole app unmounted (the
  provider sits above the router). An error boundary now answers "no" (nothing changes), shows an error toast, and
  the next confirmation retries the download; `confirm.spec` simulates the failed load
- [X] T035 Fix T013 (MUI-4): the inventory `<summary>` rows lost their disclosure triangle (`display: flex`). A
  chevron now leads each row and turns down when its `<details>` is open; the native semantics stay
  (`InventoryPage.spec`)
- [X] T036 Fix T027/T028: `startup.spec.ts` checked a hand-kept file list, so a new static import (for example
  `@/shared/ui/dialog` in `AppLayout`) slipped past it; it now follows the static import graph from `src/main.tsx`.
  `npm run size` measured with Node's zlib (149.61 kB) while Vite reports 150.94 kB for the same chunks; it now runs
  the build and sums Vite's own gzip sizes
- [X] T037 Fix T005–T025 hygiene (QA §6 item 7): specs asserted MUI class names (Principle III); they now assert
  roles, attributes and computed styles (`src/test/style.tsx`). `PreviewDialog` used hex colors; it uses theme
  tokens, and `styling.spec` guards against hex literals. The a11y spec cites FR-005 / SC-002. The test plan uses
  Vite's sizes throughout, CHANGELOG and test plan no longer overstate the checks, and test-plan §7 records the T017
  trailer slip and the shared primitives that page tasks changed

### Budget: load on demand (user decision: keep 150 kB, aim for ≤ 145 kB, make `size` a gate)

- [X] T038 Lazy-load the signed-in shell: `SignedInShell` (toasts, confirmations, header, side navigation, delivery
  status) loads after the session check behind `LoadState`; `RequireRole`, the not-found page and the Publish page
  load with the sections; start-up screens use `Box` instead of `Stack`/`Paper`. `startup.spec` asserts the shell is
  out of the start-up graph; `shell.spec` covers a shell that fails to download
- [X] T039 Route declaratively: React Router's data router (`createBrowserRouter`, `RouterProvider`,
  `errorElement`) is about 16.6 kB gzip more than declarative routing (`BrowserRouter` + `useRoutes`). The app's own
  `RouteErrorBoundary` (reset by any navigation, so "Try again" still works) replaces `errorElement`; router error
  responses no longer exist, so that branch of `describeRouteError` is gone. Tests render through `MemoryRouter`
  (`renderApp`, `RouterSpy`); `startup.spec` guards against data-router APIs at start-up
- [X] T040 (**reverted by T045**: its chunk groups made a chunk cycle that crashed the production build) Shared lazy chunks: `src/app/chunkGroups.ts` (used by `vite.config.ts`) puts MUI pieces only signed-in
  screens use into `mui-layout`, `mui-forms`, `mui-dialog`, `mui-table`, and the lazily used shared wrappers into
  `ui` (groups hold only the modules they name). `LoadState` gets its own module, so start-up code no longer pulls in
  `PageHeader`'s Stack; `startup.spec` now also forbids Stack and Paper at start-up; `chunkGroups.spec` checks the
  grouping
- [X] T041 Prefetch while idle: once the signed-in shell renders, `prefetch(likelyNext(role))` fetches the
  confirmation dialog and the sections in the person's navigation during idle time; failures are ignored (the real
  load shows its own error). Section loaders live in `pages/sectionLoaders.ts`, shared with the lazy pages
  (`prefetch.spec`; `startup.spec` keeps `prefetch.ts` out of the start-up graph)
- [X] T042 Lazy boundaries: the delivery banner showed nothing while its code loaded, and a failed download replaced
  the whole page. `DeliveryBannerSlot` shows the banner's loading line, and on failure a message with "Reload page" in
  the banner's place while the section and navigation keep working (`DeliveryBannerSlot.spec`)
- [X] T043 Constitution 4.1.0 (`/speckit-constitution`, MINOR): `npm run size` becomes gate 5 of `npm run verify`,
  and Principle VII states the 150 kB start-up budget and how it is kept. Synced to AGENTS.md, CLAUDE.md, README and
  CHANGELOG; `gates.spec` checks the scripts
- [X] T044 Coverage after T031–T043 (94.66 / 86.74 / 96.83 / 96.85) and the delivery records: test plan (bundle
  table in Vite's numbers, FR-007 met, lazy-shell UX), README (start-up budget, declarative routing), CHANGELOG

### Second browser QA run (fixes on `005-qa-followups`)

- [X] T045 Revert T040 (`git revert 3e4915a`): its chunk groups created a chunk cycle (`mui-forms` ↔ `Input`, and
  `mui-forms` statically importing feature chunks), and the production build crashed on first render
  (`__emotion_styles` of undefined). The revert restores `LoadState` in `page.tsx` and the Stack/Paper start-up rules
- [X] T046 Guard the built output: `src/build/chunkGraph.ts` reads the chunk graph of `dist/` and reports any import
  cycle between chunks and any chunk that statically imports a lazily loaded one; `npm run size` (gate 5) runs it
  before measuring. On T040's build it reports the `mui-forms` ↔ `Input` cycle and the manifests/tokens imports
  (`chunkGraph.spec`). `package.json` `engines` requires Node 22.18+ (the script runs the TypeScript checker directly)
- [X] T047 Constitution 4.2.0 (`/speckit-constitution`, MINOR): gate 5 includes the sound chunk graph; Principle VII
  says prefetching only hints the browser. Synced to AGENTS.md, CLAUDE.md, README and CHANGELOG
- [X] T048 `npm run smoke:prod` (optional): build in mock mode, `vite preview`, and the installed Edge/Chrome via
  `playwright-core` (dev, justified in `plan.md`) loads `/sign-in`, signs in and reaches Languages with no uncaught
  errors. It fails on T040's build (sign-in heading never appears). Documented in README and AGENTS.md
- [X] T049 Fix T041: prefetching called `import()`, and browsers keep a failed dynamic import failed for that URL, so
  one failed idle prefetch broke that section until a reload. The build now writes `prefetch.json` (target → built
  files, `src/build/prefetchManifest.ts`) and the shell adds `<link rel="prefetch">` hints from it, never importing
  code (`prefetch.spec` asserts the section loaders are never called; `npm run smoke:prod` checks the hints appear)
- [X] T050 Fix T034: the confirmation's "retry" couldn't work (a new `lazy()` around the same URL reuses the failed
  import). After a failed load, a persistent alert says nothing was changed and the page needs a reload, with "Reload
  page" and "Dismiss"; later confirmations answer no at once and show it again (`confirm.spec`). The other lazy
  boundaries already offer only a reload after a chunk failure (sections, shell, delivery banner)
- [X] T051 Fix T038/T041 (constitution II): the lazy loaders reached into `@/features/auth/components/RequireRole`
  and `@/features/publish/components/PublishPage`. `RequireRole` is now a lazy export of the auth index; the publish
  index exports only lazy entries (`PublishPage`, `DeliveryBanner`, `DeliveryStatusProvider`), so importing it at
  start-up adds no publish code (a static re-export pulled `delivery-context` and `format` in, +1.5 kB).
  `architecture.spec` fails on any deep feature import, static, re-exported or dynamic
- [X] T052 Fix T038 (loading states): the session check, the shell and the sign-in page showed a bare "Loading…" at
  the top left of a blank page (about 3 s on Slow 3G after sign-in). `PageLoadState` centres the loading state in a
  page frame; `index.html` carries an inline-styled placeholder ("Loading the CMS…", `role="status"`, light and dark)
  for the cold load (about 8 s blank on Slow 3G) that React replaces (`page.spec`, `indexHtml.spec`)
- [X] T053 Records after the second browser run: coverage (94.81 / 86.73 / 96.61 / 96.84), the test plan's bundle
  table (134.30 kB), the production check, and the process notes (the size-gate breach at T036–T038, the T040 revert);
  `InventoryPage.spec`'s `HTMLDetailsElement` casts become `instanceof` narrowing

### Final QA round (fixes on `005-qa-followups`)

- [X] T054 Fix T050: "Reload page" in the confirmation-failure notice passed the click event to `reloadPage` as its
  optional target, so it threw instead of reloading. The notice calls its handlers without arguments, and
  `reloadPage` takes no parameters. Every other `onClick={handler}` site was checked: none passes an event to an
  optional parameter. `confirmReload.spec` drives the app and checks the real `reloadPage` reaches `location.reload`
- [X] T055 Fix T051: `architecture.spec` only checked `@/features/…` specifiers, so relative deep imports
  (`../../auth/model/…` from another feature, `../features/auth/…` from `src/app`) passed. It now resolves every
  specifier to a project path and allows only the target feature's folder or index; table rows cover each pattern
- [X] T056 Fix T048: `smoke:prod` printed only "Timeout exceeded" when a page crashed. It now collects uncaught page
  errors and console errors and prints them on every failure path; on T040's build it shows the
  `__emotion_styles` TypeError
- [X] T057 Fix T033 (button states): in dark mode a hovered or pressed filled error button was 3.64:1 (success
  4.40:1): MUI darkens `main` for hover, under dark text. The dark scheme sets a lighter `dark` shade for primary,
  error, success and warning. `theme.spec` checks text on every filled button's hovered/pressed shade, and each
  colour on its outlined/text hover tint over page and paper, in both schemes
- [X] T058 Records after the final QA round: test plan (134.48 kB as the gate prints it, the final round's fixes,
  coverage 94.80 / 86.79 / 96.53 / 96.81, the production check), CHANGELOG (the size line, the fixes)
- [X] T059 Records: size figures reproducible from a clean checkout (134.45 kB; 134.47 with a `.env.local` in HTTP
  mode), the Tooltip chunk described as prefetched while idle and run only on its pages, the CHANGELOG's stale "browser
  run pending" line replaced by the result (0 axe violations in Edge)

> Constitution v4.2.0: one commit per task; a defect in a committed task becomes a new task appended here.

## Dependencies

T001 → T002 → (T003, T004) → T005 … T010 (in order; later primitives use `Button`) → T011 … T018 → T019 → T020 →
T021 → T027 → T028 → T029 → T030 → T022 → T023 → T024 → T025.

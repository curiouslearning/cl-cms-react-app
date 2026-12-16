---

description: "Tasks for the Curious Learning design system in the web app (Git Issue #112)"
---

# Tasks: The Curious Learning design system in the web app (Git Issue #112)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: none (the issue depends on nothing)

**Tests**: MANDATORY (Constitution III). Each task changes its specs first and runs them red (the old values, the
missing tokens or control), then implements until green.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(design-system): <TaskID> <summary>`, body
  `Spec: specs/112-design-system/tasks.md#<TaskID>`.
- Fast mode (the user's instruction for this work): each code commit runs `npm run lint`, `npm run typecheck` and the
  spec files of the files it touches (`npx jest --maxWorkers=2 <paths>`); a documents-only commit runs lint and the
  tests that read documents (`src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts`). Each says so in a
  `Gates (fast mode): …` body line. `CI=true npm run verify` runs once at the end of the branch.

## Phase 1: User Story 1 - the design's fonts, palette, type and shape (P1)

- [X] T001 [US1] Fonts. Specs first: `src/app/fonts.spec.ts` asserts the three stacks (Fira Sans body, Jost h1 to h3,
  JetBrains Mono `mono`, each with its fallbacks and the Noto faces), that `src/main.tsx` imports the `@fontsource`
  weights of the plan, that `package.json` depends on the three packages, and that no file requests a font host
  (`fonts.googleapis.com`, `fonts.gstatic.com`) or declares its own `@font-face`. Then `npm install` the three
  packages (exact 5.3.1), import the weights in `src/main.tsx`, and set the stacks in `src/app/theme.ts` (`SANS`,
  `HEADING`, `MONO`).
- [X] T002 [US1] [US2] Light palette, type and shape. Specs first: `src/app/theme.spec.tsx` pins the design's light
  values (primary `#AA0050`/`#8A0042`, text `#000000`/`#5C5657`, page `#F6F3F1`, divider `#D9D4D3`, outline and
  control border `#8C8584`, row divider `#ECE8E6`, selected row `#FBEEF3`, warning `#7A5A00`, info `#176560`, the six
  status tones), h1 36px/42px/700, h2 18px/700, card radius 16px, and keeps every contrast pair;
  `src/app/indexHtml.spec.ts` already reads the boot colours from the palette. Then change `theme.ts` and the boot
  screen's colours in `index.html`.

## Phase 2: User Story 2 - the derived dark palette (P1)

- [X] T003 [US2] Dark palette. Specs first: `theme.spec.tsx` pins the derived dark values of the spec (page
  `#141213`, paper `#1E1B1C`, primary `#F27BAE`, warning `#F4BF3B`, info `#5CC4BC`, selected row `#3A1A28`, the status
  tones) and runs every contrast pair on them. Then change `palettes.dark` and the boot screen's dark colours.

## Phase 3: User Story 3 - the shell as on the canvas (P2)

- [X] T004 [US3] Light menu, user card, drawer and top bar. Specs first: `SideNav.spec.tsx` (the sidebar on paper with
  a right border; the current item on `selectedRow` with `primary.main` text and icon and a 3px `primary.main` bar;
  the brand block as text), `SidebarUserCard.spec.tsx` (the card on `background.default`, initials on `primary.main`,
  "Sign out" outlined in `primary.main`), `focus.spec.tsx` (one ring, `primary.main`, everywhere: no sidebar ring),
  `theme.spec.tsx` (no `palette.sidebar`; the drawer on paper). Then restyle `SideNav.tsx`, `SidebarUserCard.tsx`,
  the drawer override and `TopBar.tsx` (current crumb 700), and remove `palette.sidebar` from `theme.ts`.

## Phase 4: User Story 4 - the light/dark switch (P2)

- [X] T005 [US4] "Appearance" in the top bar. Specs first: `ColorSchemeSelect.spec.tsx` (label "Appearance", the
  three choices, "Match the system" by default, picking "Dark" sets `data-mui-color-scheme="dark"` on `<html>` and
  stores `dark`, a stored choice is shown and applied on a fresh render, an unknown stored value reads as "Match the
  system", a storage that throws on write still lets the scheme change, axe), `TopBar.spec.tsx` (the select is in the banner on every page, `/library` included), `theme.spec.tsx`
  (selector `data-mui-color-scheme`). Then `colorSchemeSelector: 'data-mui-color-scheme'` in `theme.ts`, `noSsr` on the `ThemeProvider` in `App.tsx`,
  the new `src/app/layout/ColorSchemeSelect.tsx` and its place in `TopBar.tsx`.

## Phase 5: Polish

Living documents and change log (one commit each):

- [X] T006 `AGENTS.md` (§3 UI: the design system's tokens, the self-hosted fonts, no `palette.sidebar`), `README.md`
  (the design system paragraph) and `src/app/docs.spec.ts` (they name the self-hosted fonts instead of system fonts).
- [X] T007 `docs/specs/UISPEC.md`: §2 (colours light and dark, type, shape, fonts, the scheme and its switch), §3.1 to
  §3.3 (the menu, brand block, user card, top bar with "Appearance"), §7.5 (one focus ring); version, date, trace
  targets, change log.
- [X] T008 `docs/specs/DEVSPEC.md`: the stack table (fonts), the theme and start-up section (the attribute selector,
  `noSsr`, the stored mode), the test table (`fonts.spec.ts`, `theme.spec.tsx`), the accessibility notes; version,
  date, trace targets, change log.
- [X] T009 `docs/specs/TESTSPEC.md`: the counts of the specs this branch changed and added (recounted by grep), the
  totals; the manual check list (fonts and the switch in a real browser); version, date, trace targets, change log.
  Section 7 follows the full run.
- [X] T010 `docs/specs/PRD.md`: the trace line names the new UISPEC, DEVSPEC and TESTSPEC versions; version, date,
  change log.
- [X] T011 `CHANGELOG.md`: an entry under `[Unreleased]` (Added: the switch, the fonts and the three dependencies;
  Changed: the palette, type, shape and shell) with a link to this folder.

After `CI=true npm run verify` on the final head:

- [X] T012 `docs/specs/TESTSPEC.md` section 7 with that run's counts, and `specs/112-design-system/test-plan.md` from
  `.specify/templates/test-plan-template.md` (last task).

## Phase 6: Review changes of 2026-12-16

The independent review of PR #37 asked for three fixes and five nits. Each task is red first and its own commit.

- [X] T013 [US1] Font files are never inlined into the start-up stylesheet: `inlineAsset` in
  `src/build/inlineAsset.ts` refuses `.woff`/`.woff2` and `vite.config.ts` passes it as `build.assetsInlineLimit`;
  `scripts/initial-js.mjs` fails a build whose CSS carries a `data:font/` URL. Test first in
  `src/build/inlineAsset.spec.ts` (fonts refused, other assets left to Vite's default, the config uses it). The
  CHANGELOG entry and the test plan's CSS figure give the measured size (review fix 1).
- [X] T014 [US4] `StartupFailure`'s own `ThemeProvider` takes `noSsr`, so a stored dark choice is applied on its first
  render. Test first in `RouteErrorPage.spec.tsx` (`mui-mode=dark` stored: `data-mui-color-scheme="dark"` right after
  a synchronous first render) (review fix 2).
- [X] T015 [US1] The `mono` variant turns JetBrains Mono's coding ligatures off (`fontVariantLigatures: 'none'`), so
  tokens, keys and JSON read character by character. Test first in `fonts.spec.ts` (review fix 3).
- [X] T016 [US4] `ColorSchemeSelect.spec.tsx`: "Match the system" with the operating system in dark mode gives dark,
  and a storage that throws on read still shows the select on "Match the system" (review nit 4).
- [X] T017 [US1] [US2] `theme.spec.tsx` adds the unasserted contrast pairs, in both schemes: `primary.dark` as text on
  every surface; `outline` at 3:1 on page and paper; the `secondary` filled button (`contrastText` on `main` and on its
  hover shade); status labels on the page and on `selectedRow`; the `aria-disabled` button dimmed to 0.7 at 3:1
  (review nit 5).
- [X] T018 `src/shared/ui/button.tsx`: the dimmed-button comment quotes the current palette's ratios (review nit 6).
- [X] T019 [US1] `fonts.spec.ts`: `src/main.tsx`'s `@fontsource` imports are exactly the expected weights, and no
  other source file names `@fontsource` (review nit 7).
- [X] T020 `PreviewDialog.tsx`: the console's "Waiting for the game to boot…" line is not italic, as no italic mono
  face is loaded (review nit 8). Test first in `PreviewDialog.spec.tsx`.

Living documents (one commit each):

- [X] T021 `docs/specs/DEVSPEC.md`: fonts are never inlined (the build setting and the size check), `StartupFailure`
  takes `noSsr`, the test table (`inlineAsset.spec.ts`, `fonts.spec.ts`, `RouteErrorPage.spec.tsx`); version, date,
  trace targets, change log.
- [ ] T022 `docs/specs/UISPEC.md`: §2 the monospace face without ligatures; version, date, trace targets, change log.
- [ ] T023 `docs/specs/PRD.md`: the trace line names the new UISPEC, DEVSPEC and TESTSPEC versions; version, date,
  change log.

After `CI=true npm run verify` on the final head:

- [ ] T024 `docs/specs/TESTSPEC.md`: the counts of the specs this phase changed and added, section 7 with that run's
  counts; `specs/112-design-system/test-plan.md` follows; version, date, trace targets, change log (last task).

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010 → T011 → `verify` → T012 → `verify` on that head
→ push. One at a time (the team's load rule).

Review: T013 → … → T023 → `verify` → T024 → push.

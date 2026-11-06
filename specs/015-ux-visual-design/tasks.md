# Tasks: 015-ux-visual-design

**Jira**: [CLT-151](https://curiouslearning.atlassian.net/browse/CLT-151) · **Input**: [spec.md](spec.md),
[plan.md](plan.md), [research.md](research.md). Front end only; no API change.

Branch `015-ux-visual-design` from `main`. One commit per task: its tests (written first, seen failing), its code and its
`[X]`; `npm run verify` passes before each (run in Docker: `node:22.23.3-bookworm-slim`, repo mounted). Subject
`<type>(015-ux-visual-design): <TaskID> <summary>`, body `Spec: specs/015-ux-visual-design/tasks.md#<TaskID>`, trailer
`Refs: CLT-151`. `[P]` tasks touch different files and may be built in parallel, but each is its own commit, in order.
T016 was applied outside this repo by the orchestrator and has no commit here.

## Phase 1: Spec

- [X] T001 Spec artifacts: `spec.md`, `plan.md`, `research.md`, `tasks.md` (one `docs(015-ux-visual-design)` commit)

## Phase 2: Theme (US1)

- [X] T002 Font stacks, no dependency: in `src/app/theme.ts` set `typography.fontFamily` to `Arial, "Helvetica Neue",
      Helvetica, "Liberation Sans", sans-serif` and add the `mono` typography variant
      (`ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace`); `src/app/fonts.spec.ts`
      (red first): the two stacks, no `fonts.googleapis.com` / `fonts.gstatic.com` / `@font-face` / `@fontsource` in
      `index.html` or `src`, no `@fontsource` in `package.json`
- [X] T003 Tokens: in `theme.ts` replace the palettes with the research R1/R4 values for light and dark, add the typed
      augmentation (`outline`, `controlBorder`, `rowDivider`, `selectedRow`, `info`, `status`, `sidebar`, `Shape.cardRadius`),
      `h1` 28px/700, heading and body sizes, radii; extend `theme.spec.tsx` (red first) with every new pair in both
      schemes (text, semantic and `info` on page, paper and the tints; the six status tones; the sidebar pairs; control
      border 3:1; focus ring including the sidebar accent; filled and hovered primary); fix any value that fails in the
      theme
- [X] T004 Component overrides in `theme.ts`: `MuiButton` (8px, 40px, outlined border, hover shade), `MuiOutlinedInput`
      and select (control border, 8px), `MuiChip` (pill), outlined `MuiPaper` (12px, divider), `MuiTableCell` (header
      and row divider), `MuiTab`, `MuiLink` (primary, hover), `MuiDrawer`; computed-style checks in `theme.spec.tsx`; fix
      `button.spec`, `input.spec`, `table.spec` and other shared-UI specs that read the old values
- [X] T005 [P] `src/shared/ui/status-chip.tsx` (`StatusChip`, `StatusTone`, `STATUS_TONES`) with `status-chip.spec.tsx`
      (each tone's colours, label shown, native button only with `onClick`, jest-axe); `Badge` maps its variants onto the
      tones (`badge.spec.tsx` updated, labels unchanged)
- [X] T006 [P] `PageHeader` extended in `src/shared/ui/page.tsx` (`eyebrow`, `description`, `actions`; `children` kept as the
      actions alias; the `h1`) and new `src/shared/ui/section-card.tsx` (`SectionCard`: `section` named by its `h2`,
      `action`, `padding`), with `page.spec.tsx`, `section-card.spec.tsx` and jest-axe
- [X] T007 [P] `src/shared/ui/filter-bar.tsx` (`FilterBar`: named group, visible label, end-aligned summary, wraps) with
      `filter-bar.spec.tsx` (composed with `NativeSelect compact`, keyboard order, jest-axe)
- [X] T008 [P] `src/shared/ui/list-detail.tsx` (`ListDetailLayout`: list, sticky named `aside`, side by side from `lg`,
      stacked below) with `list-detail.spec.tsx` (landmark and its name, order list then aside, jest-axe)

## Phase 3: Shell (US2)

- [X] T009 Navigation model in `src/features/auth/model/permissions.ts`: `NavGroupId`, `NavItem.group`, `NAV_GROUPS`,
      `navGroupsFor(role)` (mapping in research R5), with the nav labels renamed per research R9 (Languages, Letters & sounds,
      Words, Content versions, Manifests, Upload content, Publish, Game library, MCP & developer tools, Users; specs that
      look up the old link names are updated here; empty groups dropped; `navItemsFor` unchanged), exported from the
      feature's `index.ts`; pure `src/app/layout/breadcrumbs.ts` (`breadcrumbFor(pathname)`); specs for both (every role,
      nested routes, unknown path)
- [X] T010 `SideNav` (`src/app/layout/SideNav.tsx`) rebuilt: dark sidebar, brand block, labelled groups of `NavLink`s with
      icons, current-item style, collapsible "Advanced" (`aria-expanded`/`aria-controls`, open when current), the
      sidebar focus ring; `SideNav.spec.tsx` per role (groups, no Review, no unbuilt links, `aria-current`, keyboard
      toggle) and jest-axe
- [X] T011 `SidebarUserCard` (picture or initials, name or email, role, Sign out) and `TopBar` (`header`, breadcrumb nav,
      `LanguageSelector`, no search); `AppLayout` recomposed (sidebar, top bar, `main#main-content`, `DeliveryBannerSlot` and
      `Outlet` as before) with the sign-out handler kept in `AppLayout`; update `AppLayout.spec.tsx`, `shell.spec.tsx`,
      `routes.spec.tsx`, `focus.spec.tsx` and any spec reading the old header line; new `SidebarUserCard.spec.tsx` and
      `TopBar.spec.tsx`; jest-axe on the shell
- [X] T012 Narrow screens: temporary `Drawer` around the sidebar content, menu button ("Open navigation",
      `aria-expanded`, hidden from `md` with a query that leaves jsdom on desktop), closes on link choice, Escape and
      route change, focus returns to the button; `SkipLink` ("Skip to content") as the first focusable element;
      specs for open, keyboard, Escape, link choice, focus return and skip link; `a11y.spec.tsx` adds the drawer open
- [X] T013 `DeliveryBannerSlot` frame and `DeliveryBanner` states take the theme (radius, divider, status tones for
      current/queued/rebuilding/failed); behaviour and accessible names unchanged; their specs keep passing, plus tone
      assertions
- [X] T014 Existing pages adopt the look: `Code` uses the `mono` variant, `Card` the card radius, `Muted`/headings the
      new sizes, remove ad-hoc font sizes or colours on page titles that fight the theme; `a11y.spec.tsx` stays at zero
      violations for every route and dialog; no page behaviour or accessible name changes

## Phase 4: Stack hygiene (US4)

- [X] T015 `src/app/docs.spec.ts` (red first if any hit): `README.md`, `AGENTS.md`, `CLAUDE.md` name no shadcn, Radix or
      Tailwind as the current stack (history in specs and `CHANGELOG.md` is not scanned); fix any hit; update
      AGENTS.md §3 (UI) and §5 and README to name the theme tokens, the fonts and the shared building blocks;
      `styling.spec.ts` unchanged and green
- [X] T016 Agent description (done by the orchestrator, outside this repo; no commit here): the workspace
      `.claude/agents/cms-app-dev.md` says "MUI (Material UI)" in place of "shadcn/ui"

## Phase 4b: Labels and brand (human review 2026-11-06)

- [X] T017 Page titles follow the nav labels (research R9): the `PageHeader title=` of every page of the renamed sections
      (graphemes, words, inventory, upload, apps incl. schema, content, edit and version pages, tokens, users) takes its
      nav label; new `src/app/navLabels.spec.tsx` (red first) asserts, per nav item and role, that the sidebar link, the
      breadcrumb's last crumb and the `h1` are equal; update the specs that query the old headings (`a11y.spec.tsx`
      section titles, `routes.spec.tsx`, page specs); buttons
      and prose keep their wording
- [X] T018 Brand name: `index.html` `<title>` becomes "Curious Learning · Content Management" and its cold-load text
      follows; the sign-in page and the error page show the same product name (today "Curious Reader · Content CMS"),
      and the README's first line; a check in `indexHtml.spec.ts` (red first) asserts the title and that no source file
      still says "Curious Reader · Content CMS"

## Phase 4c: Fixes found while implementing

- [X] T020 Fix T009: `src/app/signInLanding.spec.tsx` looked up the renamed nav links by their old names (the page
      headings keep the old names until T017); the committed T009 had four failing tests there

- [X] T021 Fix T011: a very long name or email in the sidebar user card truncates with an ellipsis and keeps the full
      text in its `title` (spec edge case), instead of wrapping

- [X] T022 Fix T010: the drawer closes when the window reaches `md` (it was only hidden, so MUI's modal kept `aria-hidden` on the app and its focus trap) and its paper has `aria-modal`

- [X] T023 Fix T010: the current nav item has a non-colour cue (3px accent bar on the left, weight 700) besides `aria-current` and the tint

- [X] T024 Fix T005 to T008: shared component API, additive. `SectionCard`, `FilterBar` and `ListDetailLayout` take `sx` (merged last); `SectionCard` takes `titleRef` and `titleTabIndex`; `PageHeader` `actions` and legacy `children` are mutually exclusive and `title` is a `ReactNode`; `StatusChip` and `Badge` take `aria-label` only with `onClick`

- [X] T025 Fix T007: the detail panel is focusable (`tabIndex=0`) while it is the scroll container (from `lg`), so keyboard users can scroll it (axe `scrollable-region-focusable`)

- [X] T026 Fix T010/T011: small layout nits: the user card initial takes a whole code point (`Array.from`), the avatar `<img>` has `referrerPolicy="no-referrer"`, the menu button has `aria-controls` for the drawer, breadcrumb keys are index plus label, a nav item without an icon reserves the 18px icon slot; `theme.spec.tsx` now documents why the outlined button border is not `controlBorder`

- [X] T027 Fix T014/FR-027: the unknown-route page uses `PageHeader` (the single h1) titled "Not found", so its h1 matches the breadcrumb (it showed "Page not found" at `h6`); `App.spec.tsx` and `a11y.spec.tsx` check the level-1 name

- [X] T028 Fix test reliability: `ImportDialog.spec.tsx` sets a 30 s timeout for the file (heavy MUI dialog flows take about 10 s of the 15 s default and timed out on a loaded machine); no product code changed

- [X] T029 Delivery catch-up: `CHANGELOG.md` entry for T022 to T028 and `test-plan.md` lists fixes T020 to T028 with the final test count and coverage

## Phase 5: Delivery

- [X] T019 Delivery: `CHANGELOG.md` under `[Unreleased]` (Added: the shell, shared building blocks, tokens; Changed:
      look of every page, sign-out moved to the sidebar; Dependencies: none added, system fonts), generate
      `specs/015-ux-visual-design/test-plan.md` from the template (traceability for every acceptance scenario, coverage,
      `npm run verify` and `npm run smoke:prod` results, manual checks: 320px width, zoom 200%, light and dark, keyboard
      and screen reader pass, no font requests, forced colours, rendering on Windows, macOS and Linux)

## Dependencies and order

- T002 → T003 → T004 first (theme). T005 to T008 depend on T003/T004 and are independent of each other ([P]).
- T009 before T010 (SideNav reads the groups); T017 after T009 and T011 (labels reach the breadcrumb and shell); T018 independent; T010 before T011; T011 before T012; T013 after T003 (any time after).
- T014 after T004, T005 and T011 (the shell and primitives exist). T015 independent; T016 done. T019 last.

## Report mapping (acceptance scenario → task)

US1: 1,2 → T003/T004; 3 → T005; 4 → T002; 5 → T014; 6 → T005. US2: 1,2 → T009/T010; 3,4 → T010; 5 → T009/T011;
6 → T011; 7 → T013; 8,9 → T012. US3: 1,3 → T006; 2 → T005; 4 → T007; 5 → T008. US4: 1,2 → T015; 3 → T016 (done). FR-027 → T017; FR-028 → T018.

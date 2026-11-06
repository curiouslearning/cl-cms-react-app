# Feature Specification: UX and visual design (MUI theme and app shell)

**Feature Branch**: `015-ux-visual-design` (from `main`)

**Created**: 2026-11-06

**Status**: Draft

**Jira**: [CLT-151](https://curiouslearning.atlassian.net/browse/CLT-151) (subtask of CLT-121)

**Input**: CLT-151 "[CMS] Apply new UX/visual design from the mockups (MUI theme + app shell)". The design source is
the mockup set (Nav, Topbar, Home, Asset repository / Language library), read as a visual reference only; its extracted
tokens are in `research.md`. The Language-library screens themselves are a later spec; the shared building blocks here
must serve them.

## Scope

In this repository, front end only:

- The MUI theme (`src/app/theme.ts`): the mockup's colours, status-chip palette, fonts, radii and heading size, in
  light and dark.
- The signed-in shell (`src/app/layout/`): dark sidebar with brand block and labelled groups, white top bar with a
  breadcrumb, signed-in user card, the existing delivery banner slot, and a temporary drawer on narrow screens.
- Shared building blocks in `src/shared/ui/`: `PageHeader`, `StatusChip`, `SectionCard`, `FilterBar`,
  `ListDetailLayout`.
- Existing pages take the new look through the theme and the shell; no page is rewritten beyond what that needs.
- Confirming the front end is MUI-only and fixing stale "shadcn/ui" wording in current docs.

Out of scope (each with its reason):

- **Global search** in the top bar: no search backend or spec; the ticket excludes it.
- **A Home page, the Review group's screens, Recording worklist, UI text audit, custom editors, Gameplay data editor and
  a full MCP and developer-tools screen** (today's MCP tokens page is the only part that exists): the screens do not exist; the shell links only to routes that
  exist today (FR-008).
- **The Language-library page** (tabs, filter bar, table and detail panel): its own later spec; this spec delivers
  the components it composes.
- **Changing routes, permissions or the API**: none; `src/features/auth/model/permissions.ts` only gains a group per
  navigation item. No cross-project needs.
- **Page-level redesigns** of the existing screens (forms, editors, the schema builder): they adopt the look through
  the theme only.
- **Historical specs and `CHANGELOG.md` history**: left as written (the old stack is named there on purpose).

## Ticket acceptance criteria mapping

| Ticket requirement | Where |
| --- | --- |
| MUI only; verify nothing of shadcn/Radix/Tailwind remains; fix stale wording | FR-001, FR-002, US4 |
| Theme from the mockup tokens, light and dark, WCAG AA tests extended | FR-003 to FR-007, US1 |
| Shell: dark sidebar, groups, user card, white top bar with breadcrumb, delivery banner kept, drawer on narrow screens | FR-008 to FR-015, US2 |
| Shared PageHeader, StatusChip, SectionCard, FilterBar, list + detail layout | FR-016 to FR-021, US3 |
| Existing pages adopt the look without rewrites | FR-022, US1 |
| Accessibility: WCAG 2.2 AA, jest-axe on shell and new components, landmarks, keyboard, visible focus | FR-023 to FR-025, SC-002 to SC-004 |

## Clarifications

### Session 2026-11-06

Settled from the ticket, the mockups and the code, with the recommended defaults recorded for the human to overrule
(the report lists them as open questions):

- Q: Which existing routes go in which navigation group? -> A (names are the new labels, research R9): Language library:
  Languages, Letters & sounds, Words. Games: Game library, Content versions, Upload content. Release: Manifests, Publish.
  Advanced (collapsible): MCP & developer tools, Users. Review:
  no route exists, so the group is not shown. There is no Home item (no Home route; `/` redirects to `/languages`).
- Q: Is "Advanced" used? -> A: Yes. It holds MCP & developer tools and Users, matching the mockup's own hint ("MCP,
  developer spec, users, app tools"). Collapsed unless the current route is inside it.
- Q: Where do the language picker and the delivery banner go? -> A: The language picker (spec 007) stays in the top
  bar. The delivery banner stays where it is, at the top of the main area, inside the delivery provider (the ticket:
  keep `DeliveryBannerSlot`); the mockup's placement inside the top bar is not followed.
- Q: Where does Sign out go? -> A: Into the user card at the bottom of the sidebar; the top bar no longer carries
  the email, role and button.
- Q: Mockup form-control borders (#D6D3CB, 1.5:1) fail WCAG 1.4.11 for text fields and selects. -> A: Inputs and
  selects use a darker control-border token (at least 3:1); buttons and chips keep the mockup's #D6D3CB because their
  text identifies them (`research.md` R3).
- Q: The sidebar focus ring (primary #B4410F is 2.95:1 on #1C1E21). -> A: Inside the sidebar the ring uses the accent
  #FF8A5C (7.19:1).
- Q: Fonts? -> A (human decision): no bundled web fonts, no `@fontsource`, no new dependency. The theme uses free system
  font stacks (research R2), so there is no licence question and no font request at all.
- Q: Controls' border `#8C8A84` on inputs and selects (3.45:1)? -> A: accepted by the human.
- Q: Labels? -> A (human decision): navigation items and page titles take the mockup's wording; where no mockup screen
  matches, the plain term a content editor understands. One label per page, identical in the sidebar, the breadcrumb
  and the page `h1` (research R9, FR-027). Spec 016 will replace Letters & sounds and Words with one "Library" item.
- Q: Browser tab title? -> A (human decision): `index.html` title becomes "Curious Learning · Content Management" (FR-028).

## User Scenarios & Testing

### User Story 1 - Every page looks like the new design (Priority: P1)

A person signs in and every existing section shows the new look without changing what it does: warm page background,
white cards with soft borders and 12px corners, orange-brown primary buttons with 8px corners, system sans text, 28px bold page
titles, pill status chips, and monospace for ids. The operating system's light or dark preference still applies.

**Why this priority**: it is the visible point of the ticket and covers all screens at once.

**Independent Test**: the theme spec checks every colour pair for contrast in both schemes; page specs and `a11y.spec.tsx`
still pass; the font spec checks the system stacks and that nothing requests web fonts.

**Acceptance Scenarios**:

1. **Given** the light scheme, **When** any section renders, **Then** the page background is `#F6F5F2`, cards are white
   with a `#E4E2DC` border and 12px radius, primary buttons are `#B4410F` (hover `#8A300A`) with 8px radius, and page
   titles are 28px, weight 700.
2. **Given** the OS prefers dark, **When** the app loads, **Then** it renders the derived dark scheme with no flash, and
   every text, semantic, status-chip, sidebar and focus colour pair still reaches WCAG AA (4.5:1 text, 3:1 UI).
3. **Given** a status chip of each tone, **When** it renders, **Then** it uses that tone's background/foreground pair
   and a text label (state is never shown by colour alone).
4. **Given** the built app, **When** the page loads, **Then** text uses the system sans stack and no font is downloaded
   (no request to `fonts.googleapis.com`, `fonts.gstatic.com` or a bundled font file).
5. **Given** a code, id or snapshot name (`Code`), **When** it renders, **Then** it is in the system monospace stack.
6. **Given** the existing badges (`Badge`), **When** they render, **Then** they use the status palette
   (success = green, warning = amber, destructive = red, default = grey) with the same labels as before.

---

### User Story 2 - A new app shell (Priority: P1)

A signed-in person sees a dark sidebar with the "Curious Learning / Content Management" brand block, labelled groups of
links that exist today, a collapsible "Advanced" group, and their own card with Sign out at the bottom. A white top bar
shows a breadcrumb and the language picker; the delivery banner stays at the top of the content. On a phone or small
window the sidebar is a drawer opened from a menu button.

**Why this priority**: the shell frames every screen; it is the other half of the visible change.

**Independent Test**: `AppLayout.spec.tsx`, `SideNav.spec.tsx`, `TopBar.spec.tsx` and `a11y.spec.tsx` with a user of each
role; the drawer is driven with the keyboard.

**Acceptance Scenarios**:

1. **Given** a user with role `user`, **When** the shell renders, **Then** a `nav` named "Sections" shows the groups
   "Language library" (Languages, Letters & sounds, Words), "Games" (Game library, Content versions, Upload content),
   "Release" (Manifests, Publish) and
   a collapsed "Advanced" button; there is no "Review" group and no link to a screen that does not exist.
2. **Given** a `contributor`, **When** the shell renders, **Then** the sidebar shows exactly the items
   `navItemsFor('contributor')` returns today, and a group whose items are all hidden is not shown; **Given** an `admin`,
   **Then** "Users" appears under "Advanced".
3. **Given** the current route is `/tokens`, **When** the shell renders, **Then** "Advanced" starts expanded and the
   "MCP & developer tools" item is marked current (`aria-current="page"`, highlighted `#2E3238` with the `#FF8A5C` icon).
4. **Given** "Advanced" is collapsed, **When** I press Enter or Space on it, **Then** it expands (`aria-expanded` true)
   and its items are reachable by Tab.
5. **Given** I am on `/graphemes`, **When** the top bar renders, **Then** it shows the breadcrumb
   "Language library / Letters & sounds" in a `nav` named "Breadcrumb" whose last item is `aria-current="page"`, the language
   picker, and no global search.
6. **Given** I am signed in, **When** the shell renders, **Then** the bottom of the sidebar shows my name (or email),
   role and picture or initials, and a "Sign out" button with the behaviour of today's (one request at a time, the same
   error toast, the same session-expiry handling).
7. **Given** the delivery banner, **When** the shell renders, **Then** `DeliveryBannerSlot` is still shown above the
   section, with its loading, failure and reload behaviour unchanged.
8. **Given** a viewport below the `md` breakpoint, **When** I activate the menu button ("Open navigation"), **Then** the
   sidebar opens as a modal drawer, focus moves into it, Escape or choosing a link closes it, and focus returns to the
   menu button; at `md` and above the sidebar is permanent and there is no menu button.
9. **Given** any page, **When** I press Tab first, **Then** a "Skip to content" link appears and moves focus to `main`.

---

### User Story 3 - Shared building blocks for new screens (Priority: P2)

A developer building the Language-library screens composes `PageHeader`, `StatusChip`, `SectionCard`, `FilterBar` and
`ListDetailLayout` instead of re-creating the mockup's layout.

**Why this priority**: it unblocks the next spec but changes no existing behaviour.

**Independent Test**: one `*.spec.tsx` per component, each with a jest-axe check.

**Acceptance Scenarios**:

1. **Given** `PageHeader` with an eyebrow, title, description and actions, **When** it renders, **Then** the title is the
   page's single `h1`, the eyebrow is above it, the description below it and the actions on the right (wrapping under on
   narrow widths); the existing `<PageHeader title="…">actions</PageHeader>` calls render as before.
2. **Given** `StatusChip` with `tone="green" | "purple" | "grey" | "red" | "amber" | "blue"`, **When** it renders, **Then**
   it is a pill with that tone's colours, and it is not focusable unless it is given `onClick`.
3. **Given** `SectionCard` with a title, optional action and content, **When** it renders, **Then** it is a `section`
   named by its `h2` title.
4. **Given** `FilterBar` with controls and a summary, **When** it renders, **Then** it is a named `group`; the controls
   keep their own accessible names; the summary sits at the end and wraps under the controls on narrow widths.
5. **Given** `ListDetailLayout`, **When** the viewport is at least `lg`, **Then** the list is on the left and a sticky
   `aside` named by `detailLabel` is on the right; below `lg` they stack, list first.

---

### User Story 4 - MUI only, with no stale wording (Priority: P3)

A developer or agent reading the repo's current docs and the `cms-app-dev` agent description sees the real stack (MUI),
and a test keeps shadcn, Radix and Tailwind from coming back.

**Independent Test**: `styling.spec.ts` (unchanged) and a new check on the current docs.

**Acceptance Scenarios**:

1. **Given** the source tree, manifest and config, **When** `styling.spec.ts` runs, **Then** it passes (no Tailwind
   classes, `cn()`, lucide, Radix, their packages or config).
2. **Given** `README.md`, `AGENTS.md` and `CLAUDE.md`, **When** the docs check runs, **Then** none names shadcn, Radix or
   Tailwind as part of the current stack.
3. **Given** `.claude/agents/cms-app-dev.md` at the workspace root, **Then** its description says "MUI (Material UI)" in
   place of "shadcn/ui" (done by the orchestrator, T016).

### Edge Cases

- A role that sees no item in a group (a contributor with no "Release" items): the group heading is not rendered.
- A route inside no nav item (for example `/apps/abc/schema`): the breadcrumb names the owning top-level item ("Games /
  Game library"); an unknown route shows "Not found" as its last crumb.
- A very long email or name in the user card truncates with an ellipsis and keeps the full text available (title and
  accessible name).
- A signed-in user without a picture shows initials from the name (or email); the image is decorative.
- Narrow screens: the top bar wraps (menu button, breadcrumb, language picker); the page never scrolls sideways (320px
  wide, WCAG 1.4.10); tables keep scrolling inside their container.
- Forced-colours and zoom 200%: focus rings stay visible; text does not clip.
- The language picker is loading, empty or failed (spec 007): the top bar shows the same messages as the old header.
- The shell's code fails to download: unchanged; the existing full-page recovery screen applies.
- Dark scheme: the sidebar is darker than the page; no light surface appears inside it.

## Requirements

### Functional Requirements

**Stack hygiene**

- **FR-001**: The front end MUST remain MUI-only: no shadcn/ui, Radix, Tailwind, `cn()`, class-variance-authority or
  lucide in source, manifest or config (`styling.spec.ts` keeps guarding it).
- **FR-002**: Current docs (`README.md`, `AGENTS.md`, `CLAUDE.md`) MUST NOT describe shadcn, Radix or Tailwind as the
  current stack, and a spec MUST guard it; historical specs and `CHANGELOG.md` entries stay as written. The
  `cms-app-dev` agent description (workspace `.claude/agents/cms-app-dev.md`) MUST say MUI; it is outside this repo and
  was fixed by the orchestrator (T016).

**Theme**

- **FR-003**: `src/app/theme.ts` MUST carry the mockup tokens (`research.md` R1) as the single source: page `#F6F5F2`;
  paper white; borders `#E4E2DC` and `#D6D3CB`; row divider `#EEECE7`; text `#1C1E21` / `#5E6168`; primary `#B4410F`
  (hover `#8A300A`); sidebar `#1C1E21` with active item `#2E3238`, icon accent `#FF8A5C` and brand mark `#FF6B35`.
- **FR-004**: The theme MUST define the six status tones, each a background/foreground pair: green `#E2F4E8`/`#1E6B3A`,
  purple `#F0E9FB`/`#5B3A99`, grey `#EEEEEC`/`#4A4D52`, red `#FCE8E6`/`#A2281C`, amber `#FFF1D6`/`#7A4F00`, blue
  `#E8EEF9`/`#2B4C8C`, and their dark equivalents.
- **FR-005**: Fonts MUST be free system stacks, with no web font, no `@fontsource` and no new dependency. Sans: `Arial,
  "Helvetica Neue", Helvetica, "Liberation Sans", sans-serif`. Monospace (ids, snapshots, codes): `ui-monospace,
  SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace`. No request to Google Fonts.
- **FR-006**: Shape and type MUST be: 8px radius for controls, 12px for cards and panels, pill (999px) for chips; the
  page title (`h1`) 28px / 700 with -0.01em tracking.
- **FR-007**: The existing dark scheme MUST be kept with derived dark equivalents of every new token, switching with
  `prefers-color-scheme` through CSS variables as today. `theme.spec.tsx` MUST cover every new text/background,
  semantic, status-chip, sidebar, control-border and focus pair in both schemes (4.5:1 for text, 3:1 for UI parts); a
  pair that fails is fixed in the theme, not exempted.

**Shell**

- **FR-008**: The sidebar MUST show only routes that exist today, grouped as in the Clarifications; a group with no
  visible item MUST NOT render; no link points to an unbuilt screen. Visibility MUST keep coming from
  `navItemsFor(role)` in `src/features/auth/model/permissions.ts` (`NavItem` gains a `group`).
- **FR-009**: The sidebar MUST show the brand block ("Curious Learning" / "Content Management") and the groups' labels
  as in `Nav.dc.html`; the current item is highlighted (`#2E3238`, `#FF8A5C` icon) and exposed with `aria-current`.
- **FR-010**: "Advanced" MUST be a disclosure button (`aria-expanded`, `aria-controls`) that is collapsed unless the
  current route is inside it.
- **FR-011**: The bottom of the sidebar MUST show the signed-in user card (picture or initials, name or email, role) and
  the Sign out button, with unchanged sign-out behaviour (`AppLayout`'s in-flight guard, error toast, session-expiry).
- **FR-012**: The top bar MUST be white with a bottom border, hold the breadcrumb and the language picker, and carry no
  global search.
- **FR-013**: The breadcrumb MUST be derived from the current route and the navigation model, as a `nav` named
  "Breadcrumb" with `aria-current="page"` on the last crumb.
- **FR-014**: `DeliveryBannerSlot` MUST stay at the top of the main area with its behaviour unchanged.
- **FR-015**: Below the `md` breakpoint the sidebar MUST be a temporary (modal) drawer opened from a menu button;
  at `md` and above it is permanent. Responsive rules MUST be written so that, without media-query evaluation (jsdom),
  the desktop layout renders.

**Shared building blocks** (public API in `plan.md`)

- **FR-016**: `PageHeader` MUST accept `eyebrow`, `title`, `description` and `actions`, keep its present `title` and
  `children` usage working, and render the `h1`.
- **FR-017**: `StatusChip` MUST take a `tone` and children and use the theme's status palette.
- **FR-018**: `SectionCard` MUST render a `section` labelled by an `h2` title, with an optional header action and a
  compact padding option for table-only cards.
- **FR-019**: `FilterBar` MUST render a labelled group of controls and an optional end-aligned summary, wrapping on
  narrow widths.
- **FR-020**: `ListDetailLayout` MUST render a list region and a sticky detail `aside` (named), side by side from `lg`,
  stacked below.
- **FR-021**: These components MUST live in `src/shared/ui/`, import nothing from `features/` or `app/`, take every
  value from the theme, and be loaded per component (no barrel).
- **FR-022**: Existing pages MUST keep their behaviour and accessible names; they adopt the look through the theme,
  `Badge`, `Code`, `Card` and `PageHeader`. Tests that referenced the old header text are updated with the shell.

**Accessibility and performance**

- **FR-023**: The shell has the landmarks `header` (banner), `nav` ("Sections" and "Breadcrumb"), `main` and, in a
  list-detail layout, `aside`; a "Skip to content" link is the first focusable element.
- **FR-024**: Everything is keyboard-operable with a visible focus ring in light and dark, including inside the dark
  sidebar (ring colour from the sidebar token, at least 3:1).
- **FR-025**: `a11y.spec.tsx` keeps zero axe violations for every route and dialog, and adds the shell with the drawer
  open and each new component (jest-axe).
- **FR-026**: The initial JS stays within the 150 kB gzip budget (`npm run size`); no font files are added.
  The shell stays in its lazy chunk.
- **FR-027**: Every navigation item has one label that is also its breadcrumb crumb and its page `h1` (including the
  detail and edit pages of the same section), taken from research R9; a spec asserts the three agree for each item.
- **FR-028**: The browser tab title (`index.html`) is "Curious Learning · Content Management"; the sign-in and error
  screens show the same product name; a spec asserts the title.

### Key Entities

- **Design tokens**: the named palette, status tones, sidebar colours, control border, radii and fonts in `theme.ts`.
- **Navigation group**: a labelled set of `NavItem`s (`group` id, label, collapsible flag); derived per role.
- **Status tone**: one of green, purple, grey, red, amber, blue; maps to a background/foreground pair per scheme.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Every token in `research.md` R1 appears in `theme.ts` and every pair in FR-007 has a passing contrast
  `it(...)`; zero hex literals are added outside `theme.ts` (`styling.spec.ts` stays green).
- **SC-002**: jest-axe reports zero violations on every route, on the shell with the drawer open, and on each new
  component.
- **SC-003**: A keyboard-only person can reach every sidebar item, "Advanced", the menu button, the language picker and
  Sign out, see the focus ring on each, and open and close the drawer without a pointer (shell specs).
- **SC-004**: At 320px width the shell has no horizontal page scroll (manual check in `test-plan.md`; layout rules are
  asserted where jsdom can).
- **SC-005**: `npm run verify` passes at every task commit; initial JS is at most 150 kB gzip.

## Assumptions

- The mockup HTML is a visual reference; nothing is copied from it but values. It loads Google Fonts and uses inline
  styles; this app does neither.
- The Language-library spec decides whether its language picker moves into the `PageHeader` eyebrow; until then the
  top-bar `LanguageSelector` serves Graphemes and Words (spec 007).
- Roles and permission rules are unchanged; contributors keep seeing what they see now.
- The system stacks render Latin and Latin Extended (Swahili, Hausa, Wolof); other scripts (for example Bengali) use
  the platform's own fallback font, as today. Rendering differs slightly per operating system (accepted).
- Brand wording: `index.html`'s title and the same name shown on the sign-in and error screens and in the README intro
  become "Curious Learning · Content Management" (FR-028).

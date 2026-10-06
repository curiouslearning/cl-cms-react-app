# Feature Specification: MUI Migration with Verified Accessibility

**Feature Branch**: `004-mui-migration` (from `main` at `5a1804d`)

**Created**: 2026-10-06

**Status**: Draft

**Input**: User request "let's use MUI with accessibility", relayed by the orchestrator with these decisions: replace
shadcn/ui, Radix and Tailwind completely with MUI (Material UI), no hybrid and no dead dependencies; use the current
stable MUI major with React 19 support (Emotion unless research says otherwise); one real theme in `src/app/theme.ts`
carrying the current color tokens, light and dark, following the operating system, with success and warning colors
checked for WCAG AA in both modes; add `jest-axe` and an axe check for every page (per role where the UI differs) and
every dialog with zero violations; keep every keyboard-only test passing (focus return, `aria-disabled` with kept
focus, polite toasts) and visible focus indicators; keep the 150 kB gzip entry budget or stop and report; tests keep
asserting the same user-facing behavior.

## Context

The CMS (specs 001–003) is built with shadcn/ui on Radix primitives and Tailwind CSS. The user wants it built on MUI,
with accessibility proven by automated checks rather than a manual checklist. Every screen, route and data operation
stays the same; only the look-and-feel layer and its tooling change.

## Clarifications

### Session 2026-10-06 (autonomous run; defaults chosen by the agent, open to review in the PR)

- Q: Should the CMS look like the old shadcn screens or like standard Material Design? → A: Material Design, themed
  with the CMS's existing neutral palette (near-black primary, the same destructive, success and warning hues). Pixel
  parity with the old look is not a goal; labels, texts, order of elements and behavior are.
- Q: Until now the dark palette existed but was never switched on. Should the CMS follow the OS? → A: Yes, as the
  user's decision says: light or dark follows the operating system setting.
- Q: Toasts: MUI's Snackbar announces as an alert. Keep the polite announcement? → A: Yes. Toasts stay in one polite
  live region (`role="status"`), styled with MUI; error toasts are not upgraded to assertive.
- Q: Color contrast can't be measured by axe in the test environment (no layout or styles). How is it verified? → A:
  A test computes the WCAG contrast ratio of every text color the theme defines against its background, in light and
  dark. axe's `color-contrast` rule is off in jsdom for that reason only; this is written down where the checks run.
- Q: If the entry bundle can't fit 150 kB gzip? → A: Stop and report the measured sizes and options; the budget is
  the user's call.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The CMS works exactly as before, on MUI (Priority: P1)

A staff member uses every section as before: sign-in, navigation, Languages, Inventory, Manifests, Upload, Publish,
MCP tokens, User Management, the preview, the error and unavailable screens. Texts, labels, roles, addresses and
outcomes are unchanged; the screens use MUI components and the CMS theme.

**Why this priority**: the migration must not break anything.

**Independent Test**: The full existing suite (every user story of specs 001–003) passes unchanged in what it asserts.

**Acceptance Scenarios**:

1. **Given** any flow covered by specs 001–003, **When** it runs on the MUI build, **Then** it behaves and reads the
   same (same accessible names, roles, messages and addresses).
2. **Given** the finished migration, **When** the dependencies are listed, **Then** none of shadcn/ui, Radix, Tailwind,
   `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` or an unused icon set remains.

---

### User Story 2 - Accessibility is checked automatically on every page and dialog (Priority: P1)

Every page the CMS has (for each role where it differs) and every dialog (version notes, confirmation, token reveal,
preview) passes an automated accessibility check with zero violations.

**Why this priority**: it is the core of the user's request.

**Independent Test**: Run the accessibility checks.

**Acceptance Scenarios**:

1. **Given** each route signed in as each role where the screen differs (admin, user, contributor), plus the sign-in,
   unavailable, not-found, not-authorized and error screens, **When** it is checked, **Then** there are zero
   violations.
2. **Given** each dialog open (notes, confirmation, token reveal, preview), **When** it is checked, **Then** there are
   zero violations.
3. **Given** a rule is disabled anywhere, **When** the checks are reviewed, **Then** the reason is written next to it.

---

### User Story 3 - Keyboard and screen-reader behavior stays (Priority: P1)

Keyboard-only users keep every path: focus moves into a dialog and back to the control that opened it, buttons busy
with a request stay focused and announce that they are unavailable, focus is always visible, and toasts are
announced politely.

**Independent Test**: The keyboard-only tests of specs 002–003 pass; a toast lands in the polite live region; the
theme defines a visible focus style.

**Acceptance Scenarios**:

1. **Given** any dialog, **When** it closes, **Then** focus returns to the control that opened it.
2. **Given** Sign out or an upload in flight, **When** pressed again, **Then** nothing happens and focus stays on it
   (`aria-disabled`).
3. **Given** a toast, **When** it appears, **Then** it is inside a `role="status"` polite live region.
4. **Given** keyboard focus on any button, link, input or select, **Then** a visible focus indicator is shown.

---

### User Story 4 - Light and dark themes with readable status colors (Priority: P2)

The CMS follows the operating system's light or dark preference. Status colors (success for "current" or production,
warning for "pending" or development, error) are readable in both.

**Independent Test**: The theme contrast test; rendering with a dark preference.

**Acceptance Scenarios**:

1. **Given** the OS prefers dark, **When** the CMS opens, **Then** it uses the dark palette (and light otherwise).
2. **Given** each text color of the theme (text, secondary text, primary, error, success, warning, and the text on
   filled buttons and status badges), **When** checked against its background in light and dark, **Then** the ratio
   is at least 4.5:1.

---

### Edge Cases

- A test failed only because the DOM structure changed (for example a different wrapper element): fix the query, not
  the assertion.
- The entry bundle exceeds 150 kB gzip after reasonable effort: stop and report (no budget change).
- A rule of axe can't run in the test environment (color contrast): replaced by the theme contrast test, with the
  reason written down.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every screen MUST be built from MUI components and the theme in `src/app/theme.ts`; no Tailwind classes,
  shadcn/ui or Radix code may remain.
- **FR-002**: Behavior, texts, accessible names, routes and the `CmsApi` layer MUST NOT change.
- **FR-003**: The theme MUST define light and dark color schemes from the current tokens, follow
  `prefers-color-scheme`, and include semantic success and warning colors.
- **FR-004**: Text colors in the theme MUST reach WCAG AA (4.5:1) against their backgrounds in both schemes, checked by
  a test.
- **FR-005**: Every route (per role where it differs) and every dialog MUST have a `jest-axe` check with zero
  violations; any disabled rule MUST have a written reason.
- **FR-006**: Dialogs MUST trap focus and return it to the opener; in-flight buttons MUST use `aria-disabled` and keep
  focus; toasts MUST be announced in a polite live region; focus MUST be visible.
- **FR-007**: The entry chunk MUST stay within 150 kB gzip, or the work stops and reports.
- **FR-008**: No unused dependency may remain.

### Key Entities

- **Theme**: palette (light, dark), typography, shape, focus style; the only source of colors.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the existing tests pass, with no assertion weakened.
- **SC-002**: 0 axe violations across all pages, roles and dialogs.
- **SC-003**: Every theme text color reaches ≥ 4.5:1 in light and dark.
- **SC-004**: 0 remaining shadcn/Radix/Tailwind dependencies or files.
- **SC-005**: Entry chunk ≤ 150 kB gzip (or a report); lint, typecheck, tests and build pass.

## Assumptions

- MUI 9.4.0 (current stable, React 19 peer support) with Emotion.
- axe in jsdom cannot evaluate color contrast; the theme test covers it. Real-browser checks (screen readers,
  rendering at different widths) stay manual.
- Out of scope: new features, a theme switcher control, right-to-left support.

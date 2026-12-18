# Feature Specification: The Curious Learning design system in the web app

**Feature Branch**: `112-design-system` (from `origin/develop` at `3fa5907`)

**Created**: 2026-12-16

**Status**: Ready (clarified by the agent from the issue, its decisions of 16 Dec 2026 and the design canvas; see
Clarifications)

**Input**: Git Issue #112 "Adopt the Curious Learning design system in the web app" (label `web`): the CMS uses the
design system's colours, type, spacing and radius, and its shared shell (menu and top bar), without losing any
accessibility rule the theme holds today. Decided on 16 Dec 2026: follow the design as closely as possible (where the
canvas and the tokens differ, the canvas wins); Jost, Fira Sans and JetBrains Mono, self-hosted; dark mode stays, with
a dark palette derived from the design; a light/dark switch in the app, the OS setting as the default; the canvas's
light menu and top bar in this issue.

**Issue**: #112 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: R-46 (accessibility: contrast, focus, status not by colour alone) and R-02 (the shell's
role-based menu, unchanged in content). No new id.

**Design source** (read only): the design canvas "CL CMS UI" (`tokens.json` of "Curious Learning", light theme only;
the shared boards "Menu" and "Top bar" on the page "Built and to build"; the Languages board for headings, cards and
buttons), read on 2026-12-16.

## Scope

Web app only (`cl-cms-react-app`): the theme (`src/app/theme.ts`), the fonts, the boot screen's colours
(`index.html`), the shell (sidebar, drawer, user card, top bar), a colour-scheme switch in the top bar, and the
documents that describe them. Screens keep their content and behaviour; they change look through the theme.

Out of scope: redesigning individual screens to the canvas's layouts (each screen's canvas board is its own work);
the logo image (see Clarifications); a "Home" menu item (the canvas shows one; the app has no home page).

## Clarifications

### Session 2026-12-16

Answered by the implementing agent (no human review stop, per `AGENTS.md`), within the decisions recorded on the issue.

- Q: Which values where the canvas and the tokens differ? → A: The canvas's (decided). Page `#F6F3F1`
  (surface-200), selected row and current menu item magenta-50 `#FBEEF3`, row divider `#ECE8E6`, outlined button
  border border-strong `#8C8584`, card radius 16px, h1 36px/42px/700, section titles (h2) 18px/700, body text 14px and
  13px as today. The canvas's semantic colours that are not tokens are used as they are: error `#A2281C`, success
  `#1E6B3A`, info teal-700 `#176560`; status chips green `#E2F4E8`/`#1E6B3A`, red `#FCE8E6`/`#A2281C`, grey
  `#EFEBE9`/`#5C5657`, amber yellow-200/yellow-700 `#FAE3A6`/`#7A5A00`, blue (now teal) `#E8F6F5`/`#176560`, purple
  (now magenta, as the canvas's "Flagged by AI") magenta-50/magenta-900 `#FBEEF3`/`#6E0034`.
- Q: Does the sidebar keep palette tokens of its own? → A: No. The canvas's menu is a white surface with the page's
  own colours (ink text, ink-muted labels, magenta-50 current item with magenta-500 text, border `#D9D4D3`), so it
  uses the general tokens: `background.paper`, `divider`, `text.primary`, `text.secondary`, `selectedRow` and
  `primary.main`. `palette.sidebar` and its separate focus ring go; the one focus ring (magenta-500 in light) is
  checked on every surface the menu has (paper, the current item, the user card on the page colour).
- Q: Which fonts, and how are they served? → A: Jost (headings h1 to h3, the group labels and the brand block), Fira
  Sans (everything else) and JetBrains Mono (the `mono` variant), from the `@fontsource` packages, bundled by the build
  and served from the app's own origin: no request to another host. Weights: Jost 600 and 700, Fira Sans 400, 500,
  600 and 700, JetBrains Mono 400 and 500. The stacks keep their fallbacks and the Noto faces for other scripts:
  `Jost, "Century Gothic", Futura, "Avenir Next", "Noto Sans", "Noto Sans Arabic", sans-serif`;
  `"Fira Sans", "Trebuchet MS", "Segoe UI", "Noto Sans", "Noto Sans Arabic", sans-serif`;
  `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace`.
- Q: The logo? → A: The canvas holds the CL logo as an SVG asset, but it is not a file of the canvas's project and the
  tools available could not copy it into the repository as a file; this change does not download it from anywhere
  else. The brand block is therefore text: "Curious Learning" in Jost 700, magenta (primary), with the canvas's
  eyebrow "CONTENT MANAGEMENT" (Jost 700, capitals, ink-muted) under it. Replacing the text with the logo is a
  follow-up once the file is in the repository.
- Q: Where does the light/dark switch sit, what does it offer, and how is the choice remembered? → A: In the top bar,
  to the right of the language picker, on every signed-in page: a labelled select "Appearance" with three choices,
  "Match the system" (the default), "Light" and "Dark", the same control as the language picker next to it. The choice
  is kept in this browser's local storage (MUI's colour-scheme storage) and applies on the next visit, the sign-in
  page included, before the first render of the app; only the boot placeholder ("Loading the CMS…", before any script)
  follows the OS setting. Changing the OS setting while "Match the system" is chosen changes the app at once.
- Q: The dark palette? → A: Derived from the design's hues on warm dark surfaces, each checked by the same contrast
  rules as light: page `#141213`, paper `#1E1B1C`; text `#F6F3F1` (surface-200), secondary text `#B8B0B1`; primary a
  light magenta `#F27BAE` (hover `#F7A6C8`, dark text `#1E1B1C` on it); error `#FF8A80`, success `#6FD18F` (as today);
  warning the brand yellow-500 `#F4BF3B` (hover `#F7CF6B`); info a light teal `#5CC4BC` (hover `#86D4CE`); divider
  `#3A3536`, outlined button and field border `#857D7E`, row divider `#2C2829`, selected row and current menu item
  `#3A1A28` (magenta on dark); status chips green `#17331F`/`#7FD69B`, red `#3D1B18`/`#FF9F96` (as today), grey
  `#2C2829`/`#C9C1C2`, amber `#3A2D0E`/`#F4BF3B`, blue (teal) `#123432`/`#6FD0C8`, purple (magenta)
  `#3A1A28`/`#F5A3C5`. Tints for hover and selected stay white at 5% and 10%.
- Q: Outlined buttons: the canvas draws them with border-strong (3.6:1), not the light outline of today. → A: Follow
  the canvas: `outline` becomes `#8C8584` in light (`#857D7E` in dark), the same as `controlBorder`; both stay
  separate tokens so a later change can split them again.
- Q: Spacing tokens? → A: MUI's 8px unit stays (it covers 8, 16, 24, 32, 48 and 64; 4 and 12 are `0.5` and `1.5`).
  The canvas's page padding (28px) and gaps (18px, 20px) are already what the shell uses.

### Analysis (speckit-analyze, 2026-12-16)

- Coverage: FR-001 and FR-005 → T002; FR-002 → T003; FR-003 → T002, T003 and T004 (the menu's surfaces); FR-004 →
  T001; FR-006 → T002 and T003; FR-007 and FR-010 → T004; FR-008 and FR-009 → T005; FR-011 → the full `verify`
  (`a11y.spec.tsx`). Every user story has a task; no task without a requirement.
- Gap found and settled: the edge case "local storage unavailable" had no test. T005 adds one (a storage that throws
  on write: the scheme still changes for the visit).
- Consistency: the spec, plan and tasks give the same values; the TESTSPEC counts follow the specs changed (T009).
  No constitution conflict (plan, Constitution Check). No question left for a person.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The CMS looks like the Curious Learning design (Priority: P1)

A person signs in and sees the CMS in the Curious Learning colours, type and shapes: the magenta primary, black text
on a warm off-white page, white cards with 16px corners, Jost headings and Fira Sans text, status chips in the
design's tints.

**Why this priority**: It is the issue's goal; everything else builds on the theme.

**Independent Test**: The theme's tests read the palette, typography and shape and compare them with the design's
values; the font files load from the app's own origin.

**Acceptance Scenarios**:

1. **Given** the light scheme, **When** the theme is read, **Then** primary is `#AA0050` (hover `#8A0042`), text
   `#000000`/`#5C5657`, page `#F6F3F1`, paper `#FFFFFF`, divider `#D9D4D3`, outline and control border `#8C8584`, row
   divider `#ECE8E6`, selected row `#FBEEF3`, warning `#7A5A00`, info `#176560`, and the status tones are the canvas's.
2. **Given** the theme, **When** its typography is read, **Then** the body font is Fira Sans, h1 to h3 are Jost, the
   `mono` variant is JetBrains Mono, h1 is 36px/42px/700 and h2 is 18px/700; cards have 16px corners and controls 8px.
3. **Given** the built app, **When** it loads, **Then** no request goes to a font host other than the app's own
   origin, and the fonts are part of the build.
4. **Given** the boot placeholder in `index.html`, **When** it shows before the app, **Then** it uses the new page and
   secondary-text colours, in light and dark.

---

### User Story 2 - Every rule that keeps the CMS readable still holds (Priority: P1)

Every text colour stays at 4.5:1 or more on every surface it sits on, field borders and the focus ring at 3:1, in
both schemes, and status is never shown by colour alone.

**Why this priority**: The constitution (VI) and R-46 require it; a palette change is where it breaks.

**Independent Test**: `theme.spec.tsx` checks every pair in light and dark; the accessibility suite runs axe on every
URL it lists.

**Acceptance Scenarios**:

1. **Given** either scheme, **When** each text colour (text, secondary, primary, error, success, warning, info) is
   checked on the page, paper, hover and selected tints over both, and the selected row, **Then** each reaches 4.5:1.
2. **Given** either scheme, **When** filled buttons (rest and hover) and outlined buttons (hovered tint) are checked,
   and every status tone's label, body text, secondary text, error text and primary link on its tint, **Then** each
   reaches 4.5:1.
3. **Given** either scheme, **When** the focus ring and the field border are checked on every surface, **Then** each
   reaches 3:1; the ring is 2px with a 2px offset everywhere, the menu included.
4. **Given** every URL in `a11y.spec.tsx`, **When** axe runs, **Then** it finds no violation.

---

### User Story 3 - The shell follows the canvas (Priority: P2)

The menu is a white panel with a right border, the brand block on top, the groups in Jost capitals, the current item
in a magenta-50 tint with magenta text and a 3px magenta bar; the user card sits on the page colour with a magenta
avatar and an outlined "Sign out"; the top bar is white with a bottom border, the breadcrumb and the pickers.

**Why this priority**: The issue includes the shell; it is the frame of every screen.

**Independent Test**: The shell's specs read the computed styles (tokens) of the sidebar, its current item, the user
card and the top bar, and the existing behaviour tests (groups, roles, leave guard, drawer) keep passing.

**Acceptance Scenarios**:

1. **Given** a signed-in page, **When** the sidebar renders, **Then** it is on `background.paper` with a right border
   in `divider`, its links in `text.primary`, group labels in `text.secondary` and Jost.
2. **Given** the current section, **When** its link renders, **Then** it has `aria-current="page"`, the `selectedRow`
   background, `primary.main` text and icon, bold text and a 3px `primary.main` bar on its left.
3. **Given** the user card, **When** it renders, **Then** it sits on `background.default`, its initials on a
   `primary.main` circle in `primary.contrastText`, and "Sign out" is an outlined control in `primary.main`.
4. **Given** the brand block, **When** it renders, **Then** it shows "Curious Learning" and "Content Management" as
   text (no orange tile).
5. **Given** a narrow window, **When** the drawer opens, **Then** it has the sidebar's look (paper).

---

### User Story 4 - A person chooses light or dark (Priority: P2)

A person who prefers a scheme other than their OS's picks "Light" or "Dark" under "Appearance" in the top bar; the app
changes at once and stays that way on this browser; "Match the system" returns to following the OS.

**Why this priority**: Decided on the issue; dark mode stays and a person can choose it.

**Independent Test**: The switch's spec picks each choice and reads the scheme MUI applies and the stored choice; a
fresh render with a stored choice starts in it.

**Acceptance Scenarios**:

1. **Given** no stored choice, **When** the app starts, **Then** "Appearance" shows "Match the system" and the scheme
   follows the OS.
2. **Given** the top bar, **When** the person picks "Dark", **Then** the app switches to the dark scheme and the
   choice is stored; **When** the app starts again, **Then** it starts dark.
3. **Given** "Light" chosen, **When** the person picks "Match the system", **Then** the app follows the OS again.
4. **Given** the switch, **When** it is reached by keyboard, **Then** it has a visible label "Appearance", an
   accessible name, the focus ring, and is operable with the keyboard (a native select).

### Edge Cases

- Local storage unavailable (private mode, blocked): the switch still changes the scheme for the visit; nothing fails.
- A stored value that is not one of the three: treated as "Match the system".
- Text in a script the three fonts lack (Bengali, Amharic, Arabic): the Noto faces or the system's take it, as today.
- The fonts fail to load: text shows in the fallback faces (`font-display: swap`), never invisible.
- Pages with their own language picker (`/library`, `/ui-text`): the top bar still shows "Appearance".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The theme's light palette MUST carry the design's values listed in Clarifications (tokens and the
  canvas's non-token colours), and every colour the UI uses MUST stay in the theme (constitution V).
- **FR-002**: The theme MUST carry the derived dark palette listed in Clarifications.
- **FR-003**: Every text colour MUST reach 4.5:1 on every surface it sits on, and the focus ring and field borders
  3:1, in both schemes, checked by `theme.spec.tsx` (constitution VI).
- **FR-004**: Body text MUST use Fira Sans, h1 to h3 Jost, the `mono` variant JetBrains Mono, each with the fallback
  stack in Clarifications; the font files MUST be served from the app's own origin, with no request to another host.
- **FR-005**: h1 MUST be 36px/42px/700 and h2 18px/700; cards (outlined Paper) MUST have 16px corners; controls 8px;
  chips pill.
- **FR-006**: `index.html`'s boot placeholder MUST use the new page and secondary-text colours in light and dark.
- **FR-007**: The sidebar and drawer MUST follow the canvas's menu (US3) using the general palette tokens; the
  separate sidebar palette and focus ring MUST go.
- **FR-008**: The top bar MUST carry an "Appearance" select with "Match the system" (default), "Light" and "Dark";
  the choice MUST apply at once and be remembered on the device.
- **FR-009**: The app MUST apply a stored choice from its first render, on every page including sign-in.
- **FR-010**: Status MUST NOT be shown by colour alone (chips keep their words; the current menu item keeps its bar
  and bold text).
- **FR-011**: Zero axe violations on every URL and dialog `a11y.spec.tsx` checks.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the contrast pairs in `theme.spec.tsx` pass in both schemes (no pair removed; the dark pairs
  and the menu's surfaces added).
- **SC-002**: Every colour, font size and radius in the issue's "Differences" table matches the design value, or the
  spec says why not (none expected).
- **SC-003**: Zero requests to a host other than the app's own for fonts (no `fonts.googleapis.com` or
  `fonts.gstatic.com` anywhere in the source or build).
- **SC-004**: A person changes the scheme in one step from any signed-in page, and the choice survives a reload.
- **SC-005**: Initial JS stays within the 150 kB gzip budget (fonts are not JS).

## Assumptions

- The canvas is the design source of 16 Dec 2026; later canvas changes are later work.
- The OFL-licensed font files can ship with the MIT-licensed app (the OFL allows bundling with software); the issue
  records this decision.
- jsdom cannot paint or load fonts, so the look in a real browser (font rendering, the switch's live change) is
  checked by hand; the automated tests check the theme values, the computed tokens and the stored choice.

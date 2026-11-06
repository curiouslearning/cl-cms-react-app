# Implementation Plan: UX and visual design (MUI theme and app shell)

**Branch**: `015-ux-visual-design` | **Date**: 2026-11-06 | **Spec**: [spec.md](spec.md)

**Jira**: [CLT-151](https://curiouslearning.atlassian.net/browse/CLT-151)

**Input**: Feature specification from `specs/015-ux-visual-design/spec.md`; tokens and decisions in
[research.md](research.md).

## Summary

Re-skin the CMS with the mockup's design: extend `src/app/theme.ts` (tokens, status tones, fonts, radii, dark
equivalents, contrast tests), rebuild the signed-in shell in `src/app/layout/` (dark sidebar with grouped navigation,
user card, white top bar with breadcrumb, narrow-screen drawer), and add five shared building blocks in
`src/shared/ui/` for the next (Language-library) spec. Existing pages change only through the theme, `Badge`, `Code`,
`Card` and `PageHeader`. Front end only; no API or route changes.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, Vite, Node 22.23.3 in Docker (no host Node).

**Primary Dependencies**: existing MUI (`@mui/material`, `@mui/icons-material`, Emotion). Two new, justified below.

**Storage**: N/A.

**Testing**: Jest + RTL + `user-event` + `jest-axe`, colocated specs.

**Target Platform**: browsers (desktop and phone widths).

**Project Type**: web application (single project).

**Performance Goals**: initial JS at most 150 kB gzip (`npm run size`); the shell stays lazy (`SignedInShell` chunk); no
new JS in the entry chunk. Fonts are CSS plus on-demand woff2 files.

**Constraints**: WCAG 2.2 AA; no hex literals outside `theme.ts` (`styling.spec.ts`); no `className`; per-component MUI
and icon imports; `shared/` imports nothing from `features/` or `app/`; jsdom must render the desktop layout (research R6).

**Scale/Scope**: about 40 files touched, 20 of them only through the shared components; 5 new shared components, 4 new
layout files.

## Constitution Check

| Principle | Status |
| --- | --- |
| I Strict types | OK. Module augmentation is typed; the tone and group ids are unions handled with `never` checks. |
| II Feature-driven | OK. New shared components in `src/shared/ui` (second consumer exists: pages plus the coming Language library; `PageHeader` and `Badge` already have 20+). Shell stays in `src/app/layout`. The nav model stays in the `auth` feature and is read through its `index.ts`. `shared/` imports nothing upward. |
| III Colocated, behaviour-focused tests | OK. One `*.spec.tsx` per component; tests first (red) in each task; names follow the acceptance scenarios. |
| IV Green build | OK. `npm run verify` before every commit; size gate watched at T002 (fonts) and T011 (shell). |
| V MUI + one theme | OK. Every value from `theme.ts`; the departures from the mockup (control border, sidebar focus ring) are recorded in research R3. |
| VI Accessibility | OK. Contrast tests extended for every new pair; jest-axe on the shell (drawer open and closed) and each component; landmarks, skip link, keyboard, visible focus. |
| VII Simplicity and performance | OK. No state library; the drawer and Advanced toggles are local `useState`; the shell stays lazy; no memoization. `SignedInShell` already prefetches by role; the nav group change needs no prefetch change. |
| VIII Spec-driven | OK. Spec, plan, research, tasks committed before the first task. |
| IX Dependencies | Two fonts packages, justified below; deviation: licence. |

## Dependencies (AGENTS.md §2)

| Library | Version | Problem solved | Alternatives considered | Runtime or dev | Size (gzip) | License |
| --- | --- | --- | --- | --- | --- | --- |
| `@fontsource-variable/inter` | latest 5.x at install, pinned exactly in `package.json` | Inter, the design's UI font, served by the app (no Google Fonts request) | Google Fonts link (ruled out by the ticket and by privacy for a children's-education org); self-hosting a hand-downloaded woff2 (we would own updates and licence files); the system font (not the design) | Runtime (CSS + woff2 loaded on demand; no JS) | 0 kB JS. CSS and woff2 sizes measured after T002 and recorded in `test-plan.md` | OFL-1.1 (font), MIT (package scaffolding) |
| `@fontsource-variable/jetbrains-mono` | same | JetBrains Mono for ids and snapshot names | same | Runtime (CSS + woff2; no JS) | same | OFL-1.1 |

Check list: platform cannot ship a font we do not host; no existing dependency does it; no duplicate; both actively
maintained (CSS and font files only); `npm audit` run at T002. Recorded in `CHANGELOG.md` at T017. The Technology Stack
table does not change (Styling stays "MUI theme + Emotion"), so no constitution amendment.

## Project Structure

### Documentation (this feature)

```text
specs/015-ux-visual-design/
├── spec.md
├── plan.md
├── research.md      # tokens, fonts, dark mapping, nav mapping, responsive rule
├── tasks.md
└── test-plan.md     # generated at the end (T017)
```

### Source Code

```text
src/app/theme.ts                      # tokens, augmentation, overrides (T003, T004, T002)
src/app/theme.spec.tsx                # contrast rows for every new pair (T003, T004)
src/app/fonts.spec.ts                 # new: fonts bundled, none from Google (T002)
src/app/docs.spec.ts                  # new: current docs name no old stack (T015)
src/main.tsx                          # imports the two font stylesheets (T002)
src/app/layout/
├── AppLayout.tsx / .spec.tsx         # shell composition, sign-out logic kept (T011)
├── SideNav.tsx / SideNav.spec.tsx    # sidebar content, groups, Advanced, drawer (T010, T012)
├── SidebarUserCard.tsx / .spec.tsx   # new: user card + Sign out (T011)
├── TopBar.tsx / TopBar.spec.tsx      # new: menu button, breadcrumb, language picker (T011, T012)
├── breadcrumbs.ts / breadcrumbs.spec.ts  # new: pure route -> crumbs (T009)
├── SkipLink.tsx                      # new, small (T012)
└── DeliveryBannerSlot.tsx            # frame tokens only (T013)
src/features/auth/model/permissions.ts (+ spec)  # NavItem.group, NAV_GROUPS, navGroupsFor (T009)
src/features/auth/index.ts            # exports the new group API (T009)
src/shared/ui/
├── page.tsx / page.spec.tsx          # PageHeader extended (T006)
├── status-chip.tsx / .spec.tsx       # new (T005)
├── badge.tsx                         # maps to StatusChip tones (T005)
├── section-card.tsx / .spec.tsx      # new (T006)
├── filter-bar.tsx / .spec.tsx        # new (T007)
├── list-detail.tsx / .spec.tsx       # new (T008)
├── card.tsx, layout.tsx, table.tsx, button.tsx, input.tsx, native-select.tsx  # theme-driven tweaks only (T004, T014)
README.md, AGENTS.md (§3 UI, §5)      # name the theme tokens and shared components (T015)
```

**Structure Decision**: single project; `src/shared/ui` for the shared building blocks (flat, kebab-case files, as the
existing primitives), `src/app/layout` for the shell. `architecture.spec.ts` needs no change: nothing imports another
feature's internals; `shared/ui` takes data by props.

## Design

### Theme (`src/app/theme.ts`)

- Palettes (`palettes.light`, `palettes.dark`, still exported for the contrast test) carry the tokens of research R1/R4.
  New keys, typed by module augmentation: `palette.outline`, `palette.controlBorder`, `palette.rowDivider`,
  `palette.selectedRow`, `palette.info` (standard MUI key), `palette.status.{green,purple,grey,red,amber,blue}: { bg, fg }`,
  `palette.sidebar.{bg,text,textStrong,muted,active,accent,card,avatar,divider,brand,brandGlyph}`; typography variant
  `mono`; `shape.borderRadius` stays 8 and a theme constant `cardRadius` (12) is exposed as `theme.shape.cardRadius` by
  augmenting `Shape`. Pill radius is `999` inline in the Chip override.
- Typography: `fontFamily` Inter first; `h1` 28px/700/-0.01em; `h2` 16px/600 (card titles); `body1` 14px; `body2` 13px;
  `caption` 12px; `button` 14px/600, no upper-casing (kept).
- Component overrides: `MuiButton` (8px radius, 40px height, `outlined` border `outline`, hover `primary.dark`),
  `MuiOutlinedInput` (border `controlBorder`, 8px radius, focus ring kept), `MuiChip` (pill, 12px/600), `MuiPaper`
  outlined (border `divider`, 12px radius), `MuiTableCell` (header text secondary 500; body border `rowDivider`),
  `MuiTab` (2px primary underline), `MuiLink` (primary, hover `primary.dark`, underline on hover), `MuiDrawer`
  paper (sidebar bg). The focus ring stays; a sidebar-scoped override swaps its colour for `sidebar.accent`.
- Fonts: imported in `src/main.tsx`; `index.html`'s cold-load placeholder colours follow the tokens (it is
  hex-in-HTML, outside the `styling.spec.ts` scan; `indexHtml.spec.ts` keeps passing).

### Navigation model (`permissions.ts`, pure)

```ts
export type NavGroupId = 'language-library' | 'games' | 'release' | 'advanced'
export interface NavItem { label; path; requires?; group: NavGroupId }   // group is new, required
export interface NavGroup { id: NavGroupId; label: string; collapsible: boolean; items: NavItem[] }
export const NAV_GROUPS: readonly { id; label; collapsible }[]           // fixed order: language-library, games, release, advanced
export function navGroupsFor(role: Role): NavGroup[]                      // groups with >= 1 visible item, in order
```

`navItemsFor(role)` is unchanged (flat list); `navGroupsFor` filters with it. `Review` is not in `NAV_GROUPS` until a
route exists (the group is added with its first item).

### Shell

- `AppLayout`: `Box` (flex row). Left: `SideNav` (permanent from `md`, sticky, 264px, `position: sticky; top: 0;
  height: 100svh; overflow-y: auto`). Right column: skip link, `TopBar` (`<header>`), `<main id="main-content">` (28px
  padding, max width 1240px) containing `DeliveryStatusProvider` > `DeliveryBannerSlot` + `Outlet` exactly as now.
  The sign-out handler (in-flight ref, error toast, `SessionExpiredError`) stays in `AppLayout` and is passed to the user
  card as a callback, so its tests keep their meaning.
- `SideNav`: `nav aria-label="Sections"`; brand block; one `<ul>` per group, labelled (`aria-labelledby`) by its visible group label; items are `NavLink` (`aria-current="page"` from React Router); icons from
  `@mui/icons-material` per item (decorative, `aria-hidden`); "Advanced" is a `ButtonBase` disclosure
  (`aria-expanded`, `aria-controls`) with a `Collapse`; it starts open if the current path belongs to an Advanced item.
  `SidebarUserCard` sits at the bottom (`margin-top: auto`).
- `TopBar`: `header` (banner landmark) with the menu `IconButton` (hidden from `md`), `Breadcrumbs` (MUI) inside
  `nav aria-label="Breadcrumb"`, a spacer, and `LanguageSelector`. No search.
- Narrow screens: `SideNav` renders its content in an MUI `Drawer variant="temporary"` (open state in `AppLayout`,
  closed on route change and on Escape/backdrop; MUI returns focus to the opener); the permanent copy is hidden below
  `md` with a max-width query, the menu button shown likewise (research R6).
- `SkipLink`: the first focusable element; visually hidden until focused; targets `#main-content` (`tabIndex={-1}`).
- `DeliveryBannerSlot`/`DeliveryBanner` frame: 8px radius, `divider` border, the status tones for its states (the
  mockup's current/queued/rebuilding/failed tints): `DeliveryBanner` keeps its logic; only its colours change via `sx`
  tone mapping (green/amber/blue/red). This touches `src/features/publish/components/DeliveryBanner.tsx` styling only,
  inside T013.

### Shared building blocks: public API

All are named exports of the stated module, function components, typed props (`readonly`), styled only through the theme.
(The full import paths and props are also in the report so the Language-library spec can copy them.)

```ts
// src/shared/ui/status-chip.tsx
export type StatusTone = 'green' | 'purple' | 'grey' | 'red' | 'amber' | 'blue'
export const STATUS_TONES: readonly StatusTone[]
export interface StatusChipProps {
  readonly tone: StatusTone
  readonly children: ReactNode            // the label; state is never colour alone
  readonly title?: string
  readonly onClick?: MouseEventHandler<HTMLButtonElement>   // makes it a native button (like Badge's)
  readonly 'aria-label'?: string
}
export function StatusChip(props: StatusChipProps): JSX.Element

// src/shared/ui/page.tsx   (PageHeader extended; LoadState, PageLoadState unchanged)
export interface PageHeaderProps {
  readonly title: string                  // the page's single <h1>
  readonly eyebrow?: ReactNode            // above the title: a language/app picker or a small label
  readonly description?: ReactNode        // below the title, 15px secondary
  readonly actions?: ReactNode            // right side; wraps under the title on narrow widths
  readonly children?: ReactNode           // legacy alias of `actions`; used by today's pages
}
export function PageHeader(props: PageHeaderProps): JSX.Element

// src/shared/ui/section-card.tsx
export interface SectionCardProps {
  readonly title: string                  // the <h2>; names the <section>
  readonly action?: ReactNode             // end of the header row (a link such as "All languages")
  readonly children: ReactNode
  readonly padding?: 'default' | 'compact'   // compact: a table-only card (4px 16px 8px)
  readonly titleId?: string               // optional; generated with useId otherwise
}
export function SectionCard(props: SectionCardProps): JSX.Element

// src/shared/ui/filter-bar.tsx
export interface FilterBarProps {
  readonly label?: string                 // default "Filter": the group's accessible name and the visible lead-in
  readonly children: ReactNode            // controls (NativeSelect compact, ...), each with its own accessible name
  readonly summary?: ReactNode            // end-aligned text, e.g. "Showing 8 of 742 · snapshot sw-2026-10-30.1"
}
export function FilterBar(props: FilterBarProps): JSX.Element

// src/shared/ui/list-detail.tsx
export interface ListDetailLayoutProps {
  readonly list: ReactNode                // usually a SectionCard padding="compact" holding a Table
  readonly detail: ReactNode              // the content of the aside (its own empty state when nothing is selected)
  readonly detailLabel: string            // the aside's accessible name, e.g. "Asset detail"
}
export function ListDetailLayout(props: ListDetailLayoutProps): JSX.Element
```

Layout rules: `ListDetailLayout` is a CSS grid: one column below `lg`; from `lg` `minmax(0, 3fr) minmax(320px, 1fr)`,
gap 16px, `align-items: start`; the aside is `position: sticky; top: 16px; max-height: calc(100svh - 32px);
overflow: auto`, white, 1px `divider`, 12px radius, 20px padding. The mockup's wrapping widths are (list 3 1 560, aside
1 1 320).

### Existing pages

No page rewrites. They change through: the theme (colours, radii, fonts, table and field styling), `Badge` (status
palette), `Code` (mono), `Card` (card radius), `PageHeader` (28px h1; same props), and the shell (no old header).
T014 sweeps the shared primitives and fixes any page whose ad-hoc `sx` fights the new theme (for example hard-coded
font sizes on titles); any such edit is the smallest one.

## Test strategy

- Red first in every task. Specs: `theme.spec.tsx` (contrast rows, tokens exist, mono variant, radii), `fonts.spec.ts`,
  `status-chip.spec.tsx`, `page.spec.tsx`, `section-card.spec.tsx`, `filter-bar.spec.tsx`, `list-detail.spec.tsx`,
  `permissions` spec (groups), `breadcrumbs.spec.ts`, `SideNav.spec.tsx`, `SidebarUserCard.spec.tsx`, `TopBar.spec.tsx`,
  `AppLayout.spec.tsx` (sign-out tests moved to the user card; the old "email · role" text assertion becomes the card's
  name/role), `a11y.spec.tsx` (shell + drawer open + components), `docs.spec.ts`.
- Narrow-screen behaviour is tested by activating the menu button (present in jsdom, research R6) and asserting the
  modal nav, Escape, link choice and focus return; the CSS-only hiding is covered by a manual 320px check in
  `test-plan.md`.
- Existing specs referencing the old header or nav styling (`AppLayout.spec.tsx`, `shell.spec.tsx`, `routes.spec.tsx`,
  `a11y.spec.tsx`, `focus.spec.tsx`, page specs that read the signed-in line) are updated in the task that changes what
  they read.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Two `@fontsource-variable` packages (OFL-1.1, not in AGENTS.md §2's licence list) | The ticket requires Inter and JetBrains Mono bundled, no Google request | System fonts do not match the design; hand-hosting font files loses updates and licence tracking. Needs the human's acceptance of OFL-1.1. |
| `palette.controlBorder` departs from the mockup's `#D6D3CB` on inputs | WCAG 1.4.11 (3:1) for text-field and select boundaries | Following the mockup literally fails the AA requirement the ticket also demands. |
| Sidebar-scoped focus ring colour | Primary on the dark sidebar is 2.95:1 | One ring colour everywhere fails 3:1 inside the sidebar. |
| Responsive rules written desktop-first with max-width queries | jsdom does not evaluate media queries; mobile-first rules would hide the nav in every existing test | Mocking `matchMedia` in every spec file is far more invasive. |

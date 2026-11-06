# Research: 015-ux-visual-design

**Jira**: [CLT-151](https://curiouslearning.atlassian.net/browse/CLT-151). Decisions taken from the ticket brief are
marked (CLT-151).

Sources read: the four mockup files `Nav.dc.html`, `Topbar.dc.html`, `Main.dc.html`, `AssetRepo.dc.html` (untrusted
design reference, values only), and the repo's `src/app/theme.ts`, `theme.spec.tsx`, `styling.spec.ts`,
`architecture.spec.ts`, `src/app/layout/*`, `src/shared/ui/*`, `src/features/auth/model/permissions.ts`,
`src/app/routes.tsx`.

## R1. Extracted design tokens (mockup, light)

| Token | Value | Where the mockup uses it | Theme home |
| --- | --- | --- | --- |
| Page background | `#F6F5F2` | page, top-bar search field, detail "audio" well | `palette.background.default` |
| Paper | `#FFFFFF` | cards, top bar, tables | `palette.background.paper` |
| Border (card, top bar) | `#E4E2DC` | card/section borders, top bar bottom | `palette.divider` |
| Border (control/button) | `#D6D3CB` | outlined buttons, selects, action links | `palette.outline` (new, R3) |
| Row divider | `#EEECE7` | table row top borders, list dividers, progress track | `palette.rowDivider` (new) |
| Text primary | `#1C1E21` | all body text | `palette.text.primary` |
| Text secondary | `#5E6168` | descriptions, table headers, notes | `palette.text.secondary` |
| Primary | `#B4410F` | filled buttons, links, active tab underline | `palette.primary.main` |
| Primary hover | `#8A300A` | link and button hover | `palette.primary.dark` |
| Primary text on primary | `#FFFFFF` | button labels | `palette.primary.contrastText` |
| Selected row tint | `#FFF4EE` | selected table row | `palette.action.selected` is neutral; the row tint is `palette.selectedRow` (new) |
| Sidebar background | `#1C1E21` | `Nav` | `palette.sidebar.bg` (new) |
| Sidebar text | `#C9CCD1` (hover `#FFFFFF`) | links | `palette.sidebar.text` / `.textStrong` |
| Sidebar muted | `#8B9098` | group labels, inactive icons, brand subtitle | `palette.sidebar.muted` |
| Sidebar active item | `#2E3238` (text `#FFFFFF`) | current link | `palette.sidebar.active` |
| Sidebar icon accent | `#FF8A5C` | active link icon | `palette.sidebar.accent` |
| Sidebar user card | `#26292D` (avatar `#3A3E44`) | bottom card | `palette.sidebar.card` / `.avatar` |
| Sidebar divider | `#2E3136` | above Advanced | `palette.sidebar.divider` |
| Sidebar badge | `#3A3E44` / `#FFFFFF` | count pills (not used: no counts) | not added (YAGNI) |
| Brand mark | `#FF6B35` with `#1C1E21` book glyph | logo tile | `palette.sidebar.brand` |
| Focus | (none: `outline:none` on the search input) | | the theme's own 2px ring (kept) |

Status chips (background / foreground), also used for the delivery banner's tinted states in the mockup:

| Tone | Background | Foreground | Contrast | Typical meaning in the mockup |
| --- | --- | --- | --- | --- |
| green | `#E2F4E8` | `#1E6B3A` | 5.70 | Production, Native reviewed, Asset review |
| purple | `#F0E9FB` | `#5B3A99` | 7.07 | AI first pass |
| grey | `#EEEEEC` | `#4A4D52` | 7.30 | Not reviewed, neutral |
| red | `#FCE8E6` | `#A2281C` | 6.24 | Approval needed, Flagged |
| amber | `#FFF1D6` | `#7A4F00` | 6.38 | QA, Cross-check |
| blue | `#E8EEF9` | `#2B4C8C` | 7.17 | Development, Game review |

Chip geometry: `padding 2px 9px`, radius 999px, 12px / 600, `white-space: nowrap`.

Other values: radii 8px (buttons, inputs, search, banner), 6px (small select), 10px (inner tiles, user card), 12px
(cards, panels), 999px (chips, avatars, progress bars); card padding 20px (tables card `4px 16px 8px`); page padding 28px,
max width 1240px; page title 28px / 700 / -0.01em; description 15px `#5E6168`; card title 16px / 600; KPI number 30px /
700; body 13-14px; tab 14px / 600 with a 2px bottom border (`#B4410F` active); buttons 40px (header), 38px/36px
(compact), 14px/13px 600; sidebar 264px wide (preview), item `padding 8px 10px`, radius 8px, 14px / 500, group labels
11px / 600 / 0.08em uppercase; top bar `padding 12px 28px`, breadcrumb 13px `#5E6168`; delivery banner states
(bg/border/dot): Current `#EEF7F1/#CDE8D6/#2F8F55`, Queued `#FFF6E5/#F3DFB4/#B7791F`, Rebuilding `#EEF2FB/#D2DCF2/#3B5BA9`,
Failed `#FCEEEC/#F2CFCA/#B83A2B` (the banner is the publish feature's; it takes the status tones, see plan).

### Where the mockup and the ticket or code differ

- The mockup loads Google Fonts (Inter, JetBrains Mono); the human decided on free system font stacks instead: no web
  font, no Google request, no dependency (R2). (CLT-151, review 2026-11-06)
- The mockup's top bar holds a global search and the delivery banner; the ticket drops search and keeps
  `DeliveryBannerSlot` where it is. (CLT-151)
- The mockup's Home, Review, Recording worklist, UI text audit, Game library, Custom editors, Gameplay data editor and
  MCP and developer tools screens do not exist as routes; no link to them (ticket).
- The mockup's brand mark is an inline SVG book glyph; reproduced as an MUI icon (`MenuBookOutlined`) inside the tile
  (no new package; AGENTS.md §2 allows more icons from `@mui/icons-material`).

## R2. Fonts

Decision (human review): free system fonts; no bundled web fonts, no `@fontsource`, no new dependency, so there is no
licence question and nothing to download.

- **Sans** (`typography.fontFamily`): `Arial, "Helvetica Neue", Helvetica, "Liberation Sans", sans-serif`. Arial and
  Helvetica cover Windows, macOS and iOS; Liberation Sans is the metric-compatible free font on Linux and ChromeOS;
  Android falls through to its default sans-serif.
- **Mono** (custom typography variant `mono`, used by `Code`, ids and snapshot names): `ui-monospace, SFMono-Regular,
  Menlo, Consolas, "Liberation Mono", "Courier New", monospace`.
- **Replaces** the current stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, ...`) in `theme.ts`.
  Other scripts (for example Bengali) use the platform's own fallback, as today.
- **Weights**: Arial has 400 and 700 only; weight 500 and 600 (mockup) render as 400 and 700. The theme's `button`,
  card titles and chips keep their 500/600 declarations (a browser that has the weight uses it); the design does not
  rely on the difference, and contrast is unaffected. Accepted trade-off of system fonts.
- **No Google request**: a spec (`src/app/fonts.spec.ts`) asserts the theme's two stacks, that `index.html` and `src`
  contain no `fonts.googleapis.com` / `fonts.gstatic.com`, no `@font-face` and no `@fontsource` import, and that
  `package.json` has no `@fontsource` dependency.
- **Budget**: no change to JS, CSS or assets.

## R3. Colour decisions beyond the mockup values

1. **Primary `#B4410F`**: white on it 5.67:1; it as text on the page 5.20, on paper 5.67, on `action.selected` over the
   page 4.54 (the tightest pair: the selected tint stays at 6% black so it still passes). Hover `#8A300A` (white 8.37).
2. **Semantic colours** take the status foregrounds so a semantic text, a filled badge and its chip agree: error
   `#A2281C`, success `#1E6B3A`, warning `#7A4F00`, plus a new `info` `#2B4C8C`. All pass 4.5:1 on page, paper and the
   hover/selected tints (min 4.97 on `action.selected` over the page).
3. **Control borders**: the mockup draws select/input borders in `#D6D3CB`, 1.5:1 on white. WCAG 1.4.11 requires 3:1 for
   the boundary of a text field or select (the border is the only thing that identifies it). Decision: a new
   `palette.controlBorder` `#8C8A84` (3.45:1 on white, 3.17:1 on the page) for `OutlinedInput`/`NativeSelect`; buttons,
   chips and cards keep the mockup's `#D6D3CB`/`#E4E2DC` (their text or position identifies them, and the card border
   is decorative). This is the one place the app intentionally departs from the mockup.
4. **Sidebar focus ring**: primary on `#1C1E21` is 2.95:1 (below 3:1). Inside the sidebar the ring uses
   `palette.sidebar.accent` `#FF8A5C` (7.19:1). Everywhere else the existing 2px primary ring stays.
5. **Sidebar pairs, light**: text `#C9CCD1` on `#1C1E21` 10.37; muted `#8B9098` 5.20 (on the user card `#26292D` 4.55);
   white on active `#2E3238` 12.89; accent icon on active 5.55; brand glyph `#1C1E21` on `#FF6B35` 5.89 (3:1 needed);
   avatar initials white on `#3A3E44` 10.76.
6. **Tests** (T003) express all of these as `it.each` rows in `theme.spec.tsx`, in both schemes; the numbers above
   were computed with the WCAG formula and are the starting point, not a replacement for the test.

## R4. Dark-mode mapping

The current dark scheme is neutral grey (`#0a0a0a` page, `#171717` paper, text `#fafafa`, primary `#e5e5e5`). The
mockup is warm; the dark scheme is re-derived on the same warm/blue-grey base so both schemes feel like one design,
keeping the structure (page darker than paper, translucent white hover/selected tints, `dark` shades lighter than `main`
so filled text stays AA, no Paper overlay).

| Token | Light | Dark (derived) | Notes (dark contrast) |
| --- | --- | --- | --- |
| page | `#F6F5F2` | `#121315` | |
| paper | `#FFFFFF` | `#1C1E21` | the light sidebar colour |
| divider (card border) | `#E4E2DC` | `#2E3136` | decorative |
| outline (button border) | `#D6D3CB` | `#3A3E44` | |
| rowDivider | `#EEECE7` | `#26292D` | |
| controlBorder | `#8C8A84` | `#7C8088` | 4.22 on paper, 4.69 on page |
| text.primary | `#1C1E21` | `#F2F1EE` | 14.79 on paper, 11.02 on `selected` over paper |
| text.secondary | `#5E6168` | `#A9ACB3` | 7.35 on paper, 5.48 on `selected` over paper |
| primary.main | `#B4410F` | `#FF8A5C` | 7.19 on paper, 5.36 on `selected` |
| primary.dark (hover) | `#8A300A` | `#FFA37F` | lighter on dark, as today; label text `#1C1E21` 8.59 |
| primary.contrastText | `#FFFFFF` | `#1C1E21` | 7.19 on `#FF8A5C` |
| error | `#A2281C` | `#FF8A80` | 7.32 on paper |
| success | `#1E6B3A` | `#6FD18F` | 8.90 |
| warning | `#7A4F00` | `#F0B64A` | 9.14 |
| info | `#2B4C8C` | `#8FB0F0` | 7.67 |
| action.hover / selected | 4% / 6% black | 5% / 10% white | as today |
| selectedRow | `#FFF4EE` | `#2A2420` | warm tint; text pairs checked in T003 |
| sidebar.bg | `#1C1E21` | `#0E0F11` | darker than the dark page |
| sidebar.text / muted | `#C9CCD1` / `#8B9098` | same | 11.91 / 5.97 on `#0E0F11` |
| sidebar.active | `#2E3238` | same | white 12.89, accent 5.55 |
| sidebar.accent | `#FF8A5C` | same | 8.26 on `#0E0F11` |
| sidebar.card | `#26292D` | `#1A1C1F` | muted 5.32 |
| sidebar.brand | `#FF6B35` | same | glyph `#0E0F11` 6.76 |
| status green | `#E2F4E8` / `#1E6B3A` | `#17331F` / `#7FD69B` | 7.84 |
| status purple | `#F0E9FB` / `#5B3A99` | `#2A2140` / `#C2A8F0` | 7.30 |
| status grey | `#EEEEEC` / `#4A4D52` | `#2A2C30` / `#C3C6CC` | 8.17 |
| status red | `#FCE8E6` / `#A2281C` | `#3D1B18` / `#FF9F96` | 7.78 |
| status amber | `#FFF1D6` / `#7A4F00` | `#3A2D0E` / `#F0C36A` | 8.14 |
| status blue | `#E8EEF9` / `#2B4C8C` | `#1B2A47` / `#9DB8F2` | 7.20 |

The dark chip pairs also read on paper (min 8.08 for the foreground on `#1C1E21`). All dark values are proposals
computed with the WCAG formula; the T003 test is the authority and a value that fails is adjusted there. The sidebar is
dark in both schemes; the sidebar tokens live in `palette.sidebar` for both.

How custom tokens are typed: module augmentation of `Palette`/`PaletteOptions` (`outline`, `controlBorder`, `rowDivider`,
`selectedRow`, `status`, `sidebar`) and `TypographyVariants` (`mono`) in `theme.ts`, next to the existing
`CssThemeVariables` augmentation. With `cssVariables: { colorSchemeSelector: 'media' }` MUI emits them as
`--mui-palette-*` variables per scheme, so components read `theme.vars.palette.status.green.bg` and need no hex.

## R5. Navigation mapping (existing routes only)

Existing `NAV_ITEMS` (old labels): Languages, Graphemes, Words, Inventory, Manifests, Upload, Publish, Apps, MCP tokens,
User Management (admin). Grouping below uses the new labels (R9); the human accepted the grouping.

| Group (label) | Items | Reason |
| --- | --- | --- |
| Language library | Languages (`/languages`), Letters & sounds (`/graphemes`), Words (`/words`) | per-language content; Letters & sounds and Words are language-scoped (spec 007); spec 016 replaces the last two with one "Library" item |
| Games | Game library (`/apps`), Content versions (`/inventory`), Upload content (`/upload`) | the games and their content, the uploaded engine/core/language-pack versions, and uploading them |
| Review | none exists | not shown (a group with no items does not render) |
| Release | Manifests (`/manifests`), Publish (`/publish`) | what ships |
| Advanced (collapsible, closed by default) | MCP & developer tools (`/tokens`), Users (`/users`, admin) | matches the mockup's hint "MCP, developer spec, users, app tools" |

No Home item: no Home route exists and `/` redirects to `/languages` (sidebar group-less top slot is omitted). The
mockup's "Library" item is the future Language-library screen: when its spec adds a route it adds a `NavItem` in the
"Language library" group. Order inside a group follows `NAV_ITEMS` order. A contributor sees what `navItemsFor` returns today (every non-`requires` item); only the grouping is new.
The model stays in `permissions.ts` (pure TS, no React): `NavItem.group`, `NAV_GROUPS`, `navGroupsFor(role)`.

Breadcrumb: `breadcrumbFor(pathname)` (pure, `src/app/layout/breadcrumbs.ts`) finds the nav item whose path is the
longest prefix of the pathname and returns `[group label, item label]`; deeper routes (`/apps/:id/edit`) show the same
two crumbs. Unknown path: `['Not found']`. Detail names (an app's name) are not fetched; out of scope.

## R6. Responsive and test-environment rule

jsdom does not evaluate media queries, and MUI's `useMediaQuery` returns `false` there. A "show the permanent sidebar
when `md` and up" written as `display: { xs: 'none', md: 'block' }` would hide the nav in every existing test. Rule
(spec FR-015): write the desktop layout as the default and hide it with a *max-width* query
(`theme.breakpoints.down('md')`), and show the menu button likewise: the default (no query) is the desktop layout and
the menu button is hidden with `theme.breakpoints.up('md')`. In jsdom the menu button is therefore present (harmless)
and the permanent nav is visible, so the existing `getByRole('link', { name: ... })` queries keep working. The Drawer is
mounted only while open (`keepMounted` off), so there is never a second "Sections" landmark except while the modal is
open (and then the page behind is `aria-hidden`).

## R7. Existing code to reuse or change

- `src/shared/ui/page.tsx` already exports `PageHeader({ title, children })` used by 20 files: extend it
  (`eyebrow`, `description`, `actions`; `children` kept as the actions alias) rather than add a second component.
- `src/shared/ui/card.tsx` (`Card`, `CardTitle`) stays for existing pages; `SectionCard` is the new title-in-header
  surface of the mockup. `Card`'s radius moves to the theme's card radius.
- `src/shared/ui/badge.tsx` keeps its API and maps its variants onto the status palette (success green, warning amber,
  destructive red, default grey; `outline` stays outlined).
- `src/shared/ui/layout.tsx` `Code` takes the `mono` typography.
- `src/shared/ui/native-select.tsx` already offers `compact`: used inside `FilterBar` (no new select component).
- File naming in `shared/ui` is kebab-case (`native-select.tsx`); new files follow it: `status-chip.tsx`,
  `section-card.tsx`, `filter-bar.tsx`, `list-detail.tsx`. `PageHeader` stays in `page.tsx`.
- `shared/` may not import `features/` or `app/` (architecture rule): the shared components take everything by props
  and theme; `app/layout` composes them and the feature components.

## R8. Stack hygiene findings (the "verify nothing remains" check)

Searched the repo (excluding `node_modules`, `.git` and `specs/`) for shadcn, Radix and Tailwind: the only current-file
hits are `src/app/styling.spec.ts` (the guard itself), `CHANGELOG.md` (history) and
`.specify/memory/constitution.md` (history in the Sync Impact Report). `README.md`, `AGENTS.md`, `CLAUDE.md`, `package.json`,
`vite.config.ts` and `jest.config.js` are clean; `components.json`, `src/index.css` and `lib/utils.ts` are gone.
The one stale place is outside the repo: `.claude/agents/cms-app-dev.md` (workspace root), whose description says
"shadcn/ui". T015 adds a spec that keeps the current docs clean; the agent description was fixed by the orchestrator (T016).

## R9. Labels: old to new (nav, breadcrumb and page `h1` use the same name)

Rule (human review): use the mockup's wording; where no mockup screen matches, the plain term a content editor (not a
developer) understands. One label per section, identical in the sidebar, the breadcrumb's last crumb and the `h1` of
every page in that section (list, detail, edit pages). Group labels follow the mockup too.

| Route | Old nav label and page `h1` | New label | Basis |
| --- | --- | --- | --- |
| `/languages` | Languages | **Languages** | mockup "Languages" (unchanged) |
| `/graphemes` | Graphemes | **Letters & sounds** | mockup's tab "Letters & sounds"; "graphemes" is linguist jargon. Replaced by "Library" in spec 016 |
| `/words` | Words | **Words** | mockup tab "Words" (unchanged). Replaced by "Library" in spec 016 |
| `/inventory` | Inventory | **Content versions** | the page lists each game engine, core and language pack with its versions, QA/production channel, notes and preview; no mockup screen matches, "Inventory" reads as stock-keeping |
| `/upload` | Upload | **Upload content** | the page reserves names and uploads engine, core and language-pack files; says what is uploaded |
| `/manifests` | Manifests | **Manifests** | mockup "Manifests" (unchanged) |
| `/publish` | Publish | **Publish** | mockup says "Publish & audit log", but the page shows publish status, the change lists and the last job result, not an audit log (checked in `PublishPage.tsx`); so "Publish" |
| `/apps` (and its schema, content, edit and version pages) | Apps | **Game library** | mockup "Game library"; these are the games (apps), their schema and content |
| `/tokens` | MCP tokens | **MCP & developer tools** | mockup wording. Today the page only manages MCP access tokens; it is the one existing page of that area |
| `/users` | User Management | **Users** | mockup "Users" |

Group labels (sidebar): Language library, Games, Release, Advanced (mockup); "Review" has no route and is hidden.
Brand block: "Curious Learning" / "Content Management". Browser tab and sign-in/error screens: "Curious Learning ·
Content Management".

Implementation notes: T009 renames the `NavItem.label`s in `permissions.ts`; T017 renames the page `h1`s; those are literal
strings in the page components (`PageHeader title=`); about 20 of them across `graphemes`, `words`, `inventory`,
`upload`, `apps`, `tokens` and `users` change. A spec (`src/app/navLabels.spec.tsx`) renders the first page of each nav
item for an admin and asserts the nav link text, the breadcrumb's last crumb and the `h1` are equal. Specs that look up
those headings or links by the old names (for example `findByRole('heading', { name: 'Inventory' })`) are updated in the
same task; labels used inside prose or buttons ("Upload", "Publish" as verbs) stay.

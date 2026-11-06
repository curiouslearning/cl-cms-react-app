# Test Plan: UX and visual design (MUI theme and app shell)

**Feature**: `specs/015-ux-visual-design/` | **Branch**: `015-ux-visual-design` | **Date**: 2026-11-06
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Jira**: [CLT-151](https://curiouslearning.atlassian.net/browse/CLT-151)
**Status**: Ready for sign-off (automated); the manual checks in section 5 are still to be done

## 1. Scope

### In scope

- US1: the theme (tokens, status tones, system font stacks, radii, dark scheme, component overrides) and its contrast checks.
- US2: the shell (sidebar groups, user card, top bar, breadcrumb, drawer, skip link, delivery banner tones) and the
  navigation model.
- US3: the shared building blocks (`PageHeader`, `StatusChip`, `SectionCard`, `FilterBar`, `ListDetailLayout`).
- US4: stack hygiene (docs check, `styling.spec.ts`).
- FR-027 (one label per section) and FR-028 (product name).

### Out of scope

- The Language-library screens (spec 016), a global search, the mockup's screens that have no route.
- Pixel-level rendering and media-query behaviour: jsdom evaluates neither (see section 5).

## 2. Test Approach

| Level                | Tooling                                   | Location                                                  |
| -------------------- | ----------------------------------------- | --------------------------------------------------------- |
| Behavior (components) | Jest + React Testing Library + user-event | `src/app/layout/*.spec.tsx`, `src/shared/ui/*.spec.tsx`   |
| Theme and contrast   | Jest (WCAG ratios computed from the theme) | `src/app/theme.spec.tsx`, `src/app/fonts.spec.ts`         |
| Domain logic         | Jest (pure functions)                      | `src/features/auth/model/permissions.spec.ts`, `src/app/layout/breadcrumbs.spec.ts` |
| Accessibility        | `jest-axe` on every route, dialog, the drawer | `src/app/a11y.spec.tsx` and each component spec        |
| Static analysis      | `tsc -b` (strict), oxlint                  | `npm run typecheck`, `npm run lint`                       |
| Build and size       | Vite build, chunk-graph and 150 kB gate    | `npm run build`, `npm run size`                           |
| Manual / exploratory | Browser + assistive tech (section 5)       | n/a                                                       |

**Environments**: Node 22.23.3 (Docker `node:22.23.3-bookworm-slim`), jsdom (automated); desktop and phone browsers (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1.1 | Light scheme: page `#F6F5F2`, 12px cards, `#B4410F` primary with 8px radius, 28px/700 titles | `theme.spec.tsx` → "uses the mockup colours in the light scheme", "sets the page title (h1) to 28px / 700", "component overrides (T004)" | `theme.ts` | Pass |
| US1.2 | Dark scheme, every pair reaches AA | `theme.spec.tsx` → the `it.each` contrast rows (text, semantic, `info`, status, sidebar, control border, focus ring; both schemes); "defines both color schemes" | `theme.ts` | Pass |
| US1.3 | Status chip tones with a text label | `status-chip.spec.tsx` → "the %s tone takes its background and label colour from the theme", "shows its label as text" | `status-chip.tsx` | Pass |
| US1.4 | System sans stack, no font download | `fonts.spec.ts` → "sets the sans stack as the theme font", "requests no web font", "has no @fontsource dependency" | `theme.ts`, `index.html` | Pass (no-request check by source scan; real network check in section 5) |
| US1.5 | `Code` in the mono stack | `layout.spec.tsx` → "draws code in the mono stack"; `fonts.spec.ts` → "offers a mono typography variant" | `layout.tsx` | Pass |
| US1.6 | `Badge` on the status palette, same labels | `badge.spec.tsx` → "the %s variant takes the %s status tone" | `badge.tsx` | Pass |
| US2.1 | Groups and a collapsed Advanced for a `user`; no Review, no unbuilt link | `SideNav.spec.tsx` → "groups a user's links…", "shows a group label as text, and no Review group…"; `permissions.spec.ts` → "navigation groups" | `SideNav.tsx`, `permissions.ts` | Pass |
| US2.2 | Contributor sees `navItemsFor`; empty group not shown; admin sees Users | `SideNav.spec.tsx` → "shows exactly the links navItemsFor gives a %s", "shows Users under Advanced to an admin only"; `permissions.spec.ts` | `SideNav.tsx` | Pass |
| US2.3 | `/tokens`: Advanced starts open, item current | `SideNav.spec.tsx` → "opens Advanced and marks the current item…", "draws the current item on the active tint with the accent icon" | `SideNav.tsx` | Pass |
| US2.4 | Enter or Space expands Advanced; items reachable by Tab | `SideNav.spec.tsx` → "opens Advanced from the keyboard…" | `SideNav.tsx` | Pass |
| US2.5 | Breadcrumb "Language library / Letters & sounds", language picker, no search | `TopBar.spec.tsx` → "is the page banner with a breadcrumb nav…", "holds the language picker and no search"; `breadcrumbs.spec.ts` | `TopBar.tsx`, `breadcrumbs.ts` | Pass |
| US2.6 | User card and Sign out behaviour unchanged | `SidebarUserCard.spec.tsx`; `AppLayout.spec.tsx` → "AppLayout: signing out" (failure toast, one request in flight, session expiry) | `SidebarUserCard.tsx`, `AppLayout.tsx` | Pass |
| US2.7 | Delivery banner in place, behaviour unchanged, design tones | `DeliveryBanner.spec.tsx` (all, plus "takes the design tones"); `DeliveryBannerSlot.spec.tsx`; `AppLayout.spec.tsx` → "puts the page in main#main-content…" | `DeliveryBanner.tsx`, `DeliveryBannerSlot.tsx` | Pass |
| US2.8 | Drawer on narrow screens: open, focus in, Escape or link closes, focus returns | `NavDrawer.spec.tsx` (open, Escape, keyboard, link choice, route change); `a11y.spec.tsx` → the drawer case. The breakpoint itself: section 5 | `AppLayout.tsx`, `TopBar.tsx` | Pass (media query: manual) |
| US2.9 | "Skip to content" first, moves focus to main | `NavDrawer.spec.tsx` → "skip link" | `SkipLink.tsx` | Pass |
| US3.1 | `PageHeader` eyebrow, title, description, actions | `page.spec.tsx` | `page.tsx` | Pass |
| US3.2 | `StatusChip` pill, focusable only with `onClick` | `status-chip.spec.tsx` | `status-chip.tsx` | Pass |
| US3.3 | `SectionCard` section named by its `h2` | `section-card.spec.tsx` | `section-card.tsx` | Pass |
| US3.4 | `FilterBar` named group, summary at the end, wraps | `filter-bar.spec.tsx` | `filter-bar.tsx` | Pass |
| US3.5 | `ListDetailLayout` side by side from `lg`, stacked below | `list-detail.spec.tsx` (landmark, order, grid, sticky; the max-width rule in the emitted CSS) | `list-detail.tsx` | Pass (viewport behaviour: manual) |
| US4.1 | `styling.spec.ts` passes | `styling.spec.ts` (unchanged) | n/a | Pass |
| US4.2 | Docs name no former stack | `docs.spec.ts` | `README.md`, `AGENTS.md`, `CLAUDE.md` | Pass |
| US4.3 | Agent description says MUI | Done by the orchestrator outside this repo (T016) | `.claude/agents/cms-app-dev.md` | Not verifiable here |
| FR-027 | Sidebar link, breadcrumb and `h1` use one label | `navLabels.spec.tsx` (22 pages) | the page components | Pass |
| FR-028 | Product name in the tab, sign-in, error screen, README | `indexHtml.spec.ts` → "product name" | `index.html`, `SignInPage.tsx`, `RouteErrorPage.tsx` | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| A role with no item in a group: the group is not rendered | `permissions.spec.ts` → "lists every link navItemsFor gives %s… and no group without links" | Pass |
| A route inside no nav item (nested or unknown) | `breadcrumbs.spec.ts` (nested, trailing slash, prefix of a name, unknown) | Pass |
| Very long name or email in the user card | `SidebarUserCard.spec.tsx` → "truncates a very long name…" | Pass |
| No picture: initials; picture: decorative | `SidebarUserCard.spec.tsx` | Pass |
| Language picker loading, empty or failed | `LanguageSelector` specs (unchanged) | Pass |
| Shell code fails to download | `routes.spec.tsx` / `shell.spec.tsx` (unchanged) | Pass |
| Keyboard focus ring visible everywhere, accent ring in the sidebar | `focus.spec.tsx` | Pass |
| Narrow screens: no sideways scroll at 320px, forced colours, zoom 200% | not automatable in jsdom | Manual (section 5) |

## 5. Manual & Exploratory Checklist

- [ ] 320px width: no horizontal page scroll; the top bar wraps; the menu button opens the drawer; tables scroll in their container
- [ ] Zoom 200%: text does not clip; focus rings stay visible
- [ ] Light and dark (switch the OS setting): no flash on load; the sidebar is darker than the page; no light surface in it
- [ ] Keyboard only: Tab reaches the skip link first, then the sidebar items, Advanced, the menu button, the language picker; Advanced opens with Enter and Space
- [ ] Screen reader (NVDA or VoiceOver): landmarks (banner, "Sections", "Breadcrumb", main, "Account"), `aria-current`, `aria-expanded`
- [ ] Network panel: no request to a font host and no font file
- [ ] Forced colours (Windows high contrast): focus and current item remain distinguishable
- [ ] Rendering of the system font stacks on Windows, macOS and Linux (Arial, Helvetica, Liberation Sans fallbacks)
- [ ] `npm run smoke:prod` (needs Edge or Chrome): **not run** in this environment (no browser available in Docker or on the WSL host)

## 6. Results

### Latest `npm run verify` (Docker, `node:22.23.3-bookworm-slim`)

See the table below (filled from the final run on this branch).

| Gate      | Result | Notes |
| --------- | ------ | ----- |
| lint      | Pass   | oxlint: 0 warnings, 0 errors |
| typecheck | Pass   | `tsc -b` |
| test      | Pass   | 186 suites, 3890 tests (`npm run verify`, and again with `npx jest --coverage --maxWorkers=4`); no timeouts in the final runs. In an earlier run on a loaded machine one `ImportDialog` test exceeded 15 s; T028 gives that file a 30 s timeout |
| build     | Pass   | Vite production build |
| size      | Pass   | initial JS 137.3 kB gzip (budget 150 kB; 136.8 kB before the shell) |
| smoke:prod | Not run | no browser available |

### Coverage (`npm run test:coverage`)

| Scope                | Statements | Branches | Functions | Lines |
| -------------------- | ---------- | -------- | --------- | ----- |
| All files            | 94.14%     | 86.68%   | 96.9%     | 96.43% |
| `src/app/layout/`    | 98.01%     | 89.28%   | 95.23%    | 98.85% |
| `src/shared/ui/`     | 95.51%     | 91.47%   | 96.87%    | 97.71% |
| `src/app/theme.ts`   | 100%       | 100%     | 100%      | 100%  |

## 7. Known Gaps & Risks

- The responsive behaviour (md and lg breakpoints) is only checked as emitted CSS rules, not in a real browser; the manual 320px and zoom checks cover it.
- jsdom ignores CSS specificity, so the sidebar focus ring is checked by looking up its rule (`focus.spec.tsx`); a real-browser look is in section 5.
- Weights 500 and 600 render as 400 and 700 with Arial (accepted trade-off of system fonts, research R2).
- Fixes found while implementing and in QA are their own tasks: T020 (a spec missed by T009), T021 (long names in the user card), T022 (the drawer closes at `md`), T023 (a non-colour cue for the current page), T024 (shared component API: `sx`, `titleRef`, `titleTabIndex`, `PageHeader` `actions` and a `ReactNode` title, `aria-label` only when interactive), T025 (keyboard-focusable detail panel), T026 (layout nits), T027 (the Not found page uses `PageHeader`, h1 "Not found") and T028 (30 s timeout for the `ImportDialog` spec).
- Heavy suites can time out when the machine is loaded; they pass alone (the `ImportDialog` spec now has a 30 s timeout, T028).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
| Reviewer  |      |      |          |

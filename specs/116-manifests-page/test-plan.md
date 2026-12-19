# Test Plan: Manifests page, the next part

**Feature**: `specs/116-manifests-page/` | **Branch**: `116-manifests-page` | **Date**: 2026-12-19
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the two-panel page at `/manifests` and `/manifests/:id`: the grouped list, the selected manifest, deep links,
  Back, one panel at a time below `md`.
- US2: "New manifest", "Edit name and description", "Delete manifest" (not for a language manifest).
- US3: switch a game on or off, retitle it, move it up or down.
- US4: "Language library assets delivered" from the language's asset set.
- US5: read only for contributors.
- The client's five new methods and their mock.

### Out of scope

- The API (its #121 routes, unchanged): tested in the API repo.
- Manifest states, promote and their chips and steps (#122); "not native reviewed" (#40); "Open worklist" (#41);
  "Preview on device"; who receives a manifest (#65); a per-manifest asset set, UI audio and UI text counts and a
  download size for a new device (the API gives none).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event + jest-axe | `src/features/manifests/components/*.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/manifests/model/*.spec.ts`         |
| Client and mock            | Jest with `fakeFetch`; the mock API             | `src/shared/api/http/gameManifests.spec.ts`, `src/shared/api/mock/gameManifests.spec.ts`, `createHttpApi.spec.ts` |
| Shell and a11y             | Jest over the whole app                         | `App.spec.tsx`, `a11y.<role>.spec.tsx`, `a11y.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build, size budget              | `npm run size`                                   |
| Manual / exploratory       | Not done (see §5)                               | n/a                                              |

**Environments**: Node 22 in the gate container (`node:22-bookworm-slim`, arm64), jsdom.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1.1 | The list grouped, rows link with language and purpose, the prompt | `ManifestsPage.spec.tsx` → "lists the manifests grouped, …"; `manifestList.spec.ts` | `ManifestsPage.tsx`, `ManifestList.tsx`, `model/manifestList.ts` | ✅ Pass |
| US1.2 | Deep link current, another one without reading the list again, Back | `ManifestsPage.spec.tsx` → "opens a manifest from a deep link …" | `ManifestsPage.tsx`, `src/app/routes.tsx` | ✅ Pass |
| US1.3 | No manifest | `ManifestsPage.spec.tsx` → "says there are none yet …" | `ManifestsPage.tsx` | ✅ Pass |
| US1.4 | The list fails, "Try again" | `ManifestsPage.spec.tsx` → "shows the loading state, then the reason …" | `ManifestsPage.tsx` | ✅ Pass |
| US1.5 | One panel below `lg` (1200px), both from it; nothing wider than the page | `ManifestsPage.spec.tsx` → "shows one panel below the lg breakpoint …"; `ManifestPage.spec.tsx` → "puts the games table in its own scroll region …"; `table.spec.tsx`; layout by hand (§5) | `ManifestsPage.tsx`, `ManifestPage.tsx`, `ManifestGames.tsx`, `src/shared/ui/table.tsx` | ✅ Pass |
| US2.1 | Create a manifest; it opens and the list shows it | `ManifestsPage.spec.tsx` → "lets an editor create …" | `ManifestDialogs.tsx` | ✅ Pass |
| US2.2 | A refusal stays in the dialog | `ManifestsPage.spec.tsx` → "keeps the dialog open …", "asks for a name …" | `ManifestDialogs.tsx` | ✅ Pass |
| US2.3 | Rename and describe; header and list follow | `ManifestPage.spec.tsx` → "lets an editor rename and describe …", "asks for a name, and sends nothing …" | `ManifestPage.tsx`, `ManifestDialogs.tsx` | ✅ Pass |
| US2.4 | Delete an other manifest; cancel; none for a language manifest | `ManifestPage.spec.tsx` → "asks first, then deletes …", "keeps it …", "offers no delete …" | `ManifestPage.tsx` | ✅ Pass |
| US3.1 | Switch on/off | `ManifestPage.spec.tsx` → "lets an editor switch a game off and on …" | `ManifestPage.tsx` | ✅ Pass |
| US3.2 | Retitle; empty resets | `ManifestPage.spec.tsx` → "lets an editor give a game its own title …" | `ManifestDialogs.tsx` | ✅ Pass |
| US3.3 | Move up/down | `ManifestPage.spec.tsx` → "lets an editor move a game up and down …" | `ManifestPage.tsx` | ✅ Pass |
| US3.4 | A stale page: conflict message, read again | `ManifestPage.spec.tsx` → "reads the manifest again when someone else changed it" (and #123's pin cases) | `ManifestPage.tsx` | ✅ Pass |
| US4.1 | Counts by type | `ManifestPage.spec.tsx` → "counts the language's asset set by type …"; `deliveredAssets.spec.ts` | `LanguageAssetsCard.tsx`, `model/deliveredAssets.ts` | ✅ Pass |
| US4.2 | What is missing, or nothing; which games are checked; a language with no asset set | `ManifestPage.spec.tsx` → same, "says nothing is missing and that every game is checked …", "says only that the language has no asset set …" | `LanguageAssetsCard.tsx` | ✅ Pass |
| US4.3 | Failure with "Try again", games kept | `ManifestPage.spec.tsx` → "shows the reason with "Try again" when the asset set fails …" | `LanguageAssetsCard.tsx` | ✅ Pass |
| US5.1 | No control for contributors | `ManifestsPage.spec.tsx` → "offers contributors no …"; `ManifestPage.spec.tsx` → "offers contributors no edit/rename/move", "shows contributors "Off" with no switch" | all | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| One write at a time | `ManifestPage.spec.tsx` → "sends no second request while a change is running" (#123) | ✅ |
| The first game has no "Move up", the last no "Move down" | `ManifestPage.spec.tsx` → "lets an editor move a game up and down …" | ✅ |
| Nothing changed sends nothing (name, title) | `ManifestPage.spec.tsx` → "asks for a name, and sends nothing …"; the retitle dialog closes | ✅ |
| The API's refusals in the mock | `mock/gameManifests.spec.ts` (Git Issue 116 block) | ✅ |
| Games of the manifest not checked by the asset set | `deliveredAssets.spec.ts` | ✅ |
| Review M1: each dialog and confirmation axe-checked while open | `ManifestPage.spec.tsx`, `ManifestsPage.spec.tsx` → `axe(document.body)` (T016) | ✅ |
| Review M2: a refused name, description or title keeps the dialog and what was typed | `ManifestPage.spec.tsx` → "keeps the dialog open with what was typed …" (×2, T017) | ✅ |
| Review M3: the asset card read again after a change | `ManifestPage.spec.tsx` → "reads the asset set again after a change to the manifest" (T018) | ✅ |
| Review M4: a switched-off game not checked | `deliveredAssets.spec.ts` → "counts a switched-off game as not checked …" (T019) | ✅ |
| Review M5: focus on the list after a delete | `ManifestPage.spec.tsx` → "asks first, then deletes … with focus on the list" (T020) | ✅ |
| Review L1: a delete ending after another manifest was chosen | `ManifestPage.spec.tsx` → "stays on another manifest chosen while the delete was running" (T021) | ✅ |
| Review L2: a write answered 404 | `ManifestPage.spec.tsx` → "shows that the manifest doesn't exist, and reads the list again, …" (T022) | ✅ |
| Review L4: two games with one title, focus after a move | `ManifestPage.spec.tsx` → "keeps focus on the moved game when another game has the same title" (T024) | ✅ |
| Browser: the page scrolled sideways at 1024px | `ManifestsPage.spec.tsx` → "shows one panel below the lg breakpoint …", `table.spec.tsx` and `ManifestPage.spec.tsx` → the "Games table" region (T030); the widths by hand (§5) | ✅ |
| Browser: every game of English's manifest "not checked" (the mock's empty asset set) | mock `requirements.spec.ts` → "checks each game of the language's language manifest that ships …", "lists by key the library items …"; `deliveredAssets.spec.ts` → "matches the mock's English answer …" (T031) | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard-only: tab through the list links, the header actions and each row's buttons
- [ ] Screen reader announces the list's current item and the toasts
- [ ] Color contrast in light and dark themes (theme tokens only; `theme.spec.tsx`)
- [x] Narrow screen (below `lg`): the list at `/manifests`, the manifest at `/manifests/:id`
- [x] No sideways scroll of the page at 360, 768, 1024, 1200 and 1440px, at `/manifests` and `/manifests/:id`; the
  Games table scrolls in its region at 1200px and below, and fits at 1440px
- [x] The assets card on English's language manifest: Letters 6, nothing missing for the 4 games checked, 1 not
  checked (Sight Words, which has no icon)
- [ ] Cross-browser

The checked items were done by hand in a Vite preview server on mock data (`VITE_API_MODE=mock`, Chromium in the
desktop app's browser pane), as an admin; no running stack was used (the local stacks are out of bounds for this
work).

## 6. Results

### Latest run

| Gate | Result | Notes |
| ---- | ------ | ----- |
| Lint | Pass | per commit, fast mode |
| Typecheck | Pass | per commit |
| Tests (touched folders + whole-tree specs) | Pass | `src/features/manifests` 11 suites with the whole-tree specs; `src/shared/api`; `src/app` a11y and App; after the browser findings `src/shared/ui`, `src/shared/api/mock`, `src/features/requirements`, `home`, `activity-library` |
| Coverage | CI | No full local run on a branch: CI's `verify` on the pull request is the full run |
| Size | Pass | `npm run size`: 138.56 kB initial JS (budget 150 kB), 82 chunks, no cycles (after the review fixes) |

Tests: 49 added, 4 removed (43 and 3 after the review; the browser findings added 7 and removed 2, one of them a
test this branch had added).

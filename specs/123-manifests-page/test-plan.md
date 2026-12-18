# Test Plan: Manifests page in the web app

**Feature**: `specs/123-manifests-page/` | **Branch**: `123-manifests-page` | **Date**: 2026-12-18
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the Manifests list at `/manifests`, in the Release group for every role.
- US2: one manifest at `/manifests/:id`: header, published note, games with pins, newer versions, problems, asset
  check, the cross-check notice.
- US3: an editor moves a pin (with a confirmation), with stale-copy and refusal handling.
- US4: an editor adds and removes games.
- US5: read only for contributors.
- US6: Content versions names the manifests that pin a version it can't delete.
- The client (`CmsApi.gameManifests`), its mock, and the contract snapshot from the API at `820e29a`.

### Out of scope

- The API (Git Issue #121, merged into the API's `develop`): its own tests are in the API repo.
- What the issue leaves out: manifest states and promote (#122), "not native reviewed" (#40), "Open worklist" (#41),
  "Preview on device", Home's cross-check row. Creating, renaming, describing and deleting a manifest, and switching
  a game on or off, retitling and reordering (routes exist; not built in this change).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event + jest-axe | `src/features/manifests/components/*.spec.tsx`, `src/features/inventory/components/InventoryPage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/manifests/model/*.spec.ts`         |
| Client and mock            | Jest with `fakeFetch`; the mock API             | `src/shared/api/http/gameManifests.spec.ts`, `src/shared/api/mock/gameManifests.spec.ts`, `createHttpApi.spec.ts` |
| Contract                   | Fixtures checked against the API's `GameManifest` and `GameManifestSummary` schemas | `src/test/contractFixtures.spec.ts` |
| Shell, menu, a11y          | Jest over the whole app                         | `App.spec.tsx`, `SideNav.spec.tsx`, `breadcrumbs.spec.ts`, `prefetch.spec.ts`, `permissions.spec.ts`, `a11y.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build, size budget              | `npm run size`                                   |
| Manual / exploratory       | Not done (see §5)                               | n/a                                              |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`, arm64), jsdom (automated). No browser run.

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then)         | Spec file → test name                           | Target file                | Status |
| ----- | ---------------------------------------------- | ----------------------------------------------- | -------------------------- | ------ |
| US1 | A table lists each manifest with name link, language, purpose, version, games, last change | `ManifestsPage.spec.tsx` → "lists every manifest with its language, purpose, version, games and last change, each name a link to it" | `ManifestsPage.tsx` | ✅ Pass |
| US1 | No manifest → says none yet and where they come from | "says there are none yet, and where they come from, with no manifest" | `ManifestsPage.tsx` | ✅ Pass |
| US1 | List fails → reason with "Try again" | "shows the loading state, then the reason with \"Try again\" when the list fails, and loads it again" | `ManifestsPage.tsx` | ✅ Pass |
| US1 | "Manifests" in the Release group, current with its breadcrumb | `permissions.spec.ts` → "holds Manifests then Publish for %s"; `SideNav.spec.tsx`; `breadcrumbs.spec.ts` (`/manifests`, a manifest); `App.spec.tsx` → "Manifests (Git Issue 123, FR-001)" | `permissions.ts`, `SideNav.tsx`, `routes.tsx` | ✅ Pass |
| US2 | Header and published note (language manifest vs study) | `ManifestPage.spec.tsx` → "shows the header: …"; "says a study manifest is not published" | `ManifestPage.tsx` | ✅ Pass |
| US2 | Each row: position, title, key, Off, pins, not ready, newer version, ships and problems, check | "shows each game's position, title and key, pins, newer version, shipping state and check"; "says why a game does not ship, a gone pin included" | `ManifestGames.tsx`, `manifestWords.ts` | ✅ Pass |
| US2 | Short or failed checks → notice with a link to the language assets | "counts the games whose check is short or could not run, …" | `ManifestPage.tsx` | ✅ Pass |
| US2 | No games → said | "says a manifest with no games has none" | `ManifestGames.tsx` | ✅ Pass |
| US2 | Unknown id → doesn't exist, link to all | "says an unknown manifest doesn't exist, with a link to all of them" | `ManifestPage.tsx` | ✅ Pass |
| US3 | Choose another version, confirm → pin moves, version + 1 | "offers the part's versions, newest first, asks first, then moves the pin and shows the new version" | `PinSelect.tsx`, `pinVersions.ts`, `ManifestPage.tsx` | ✅ Pass |
| US3 | Cancel → nothing changes | "changes nothing when the person cancels" | `ManifestPage.tsx` | ✅ Pass |
| US3 | API refuses → its message, pin stays | "shows the API's reason when it refuses the version, and the pin stays" | `ManifestPage.tsx` | ✅ Pass |
| US3 | `MANIFEST_CHANGED` → said, read again | "says someone else changed the manifest and loads it again on MANIFEST_CHANGED" | `ManifestPage.tsx` | ✅ Pass |
| US2 | A switched-off game says it can't be switched on here; a language manifest links to the language's app list | "says a switched-off game can't be switched on here, and links a language manifest to the language's app list"; "says it too for a study manifest, with no link to a language" | `ManifestGames.tsx`, `manifestWords.ts` | ✅ Pass |
| US2 | A pinned version that is gone says so | "says a pinned version that no longer exists is gone, not that nothing is pinned, …" | `ManifestGames.tsx`, `PinSelect.tsx`, `manifestWords.ts` | ✅ Pass |
| US3 | A version whose files are not stored (`PACK_NOT_READY`) → plain message, pin stays | "says in plain words that a version's files are not stored yet (PACK_NOT_READY), and the pin stays"; "shows the API's reason for any other refusal, and the pin stays" | `ManifestPage.tsx` | ✅ Pass |
| US3 | `MANIFEST_CHANGED` also reads the versions again, and no change is made until both are in | "reads the versions to pin again too on MANIFEST_CHANGED"; "does not start another change while the manifest is read again …"; "keeps the games on screen while the manifest is read again …" | `ManifestPage.tsx` | ✅ Pass |
| US4 | Add a game → at the end with its pins | "adds a game the language has but the manifest does not list, at the end, with its pins" | `AddGame.tsx` | ✅ Pass |
| US4 | Nothing to add → said | "says when there is no game to add" | `AddGame.tsx` | ✅ Pass |
| US4 | Remove after confirm; cancel keeps it | "asks first, then removes the game, which can be added again"; "keeps the game when the person cancels" | `ManifestPage.tsx` | ✅ Pass |
| US5 | Contributor: no select, add or remove; read-only line on both pages | "says contributors have read-only access and shows no control"; `ManifestsPage.spec.tsx` → "says contributors have read-only access (US5)" | `ManifestPage.tsx`, `ManifestsPage.tsx` | ✅ Pass |
| US6 | 409 `VERSION_IS_PINNED` → toast names manifests, version stays | `InventoryPage.spec.tsx` → "names the manifests that pin a version on 409 VERSION_IS_PINNED, …" (3 cases) | `useDeleteVersion.ts` | ✅ Pass |
| FR (client) | The five calls, decoders, refusals | `http/gameManifests.spec.ts` (9); `createHttpApi.spec.ts` (155 members, 147 requests) | `http/gameManifests.ts` | ✅ Pass |
| FR (mock) | The mock follows the API's rules | mock `gameManifests.spec.ts` (8) | `mock/gameManifests.ts`, `mock/catalog.ts` | ✅ Pass |
| FR (a11y, lazy) | Zero axe violations, every role; lazy section within budget | `a11y.spec.tsx` (`/manifests` and a manifest, three roles); axe in the page specs; `npm run size` | `lazyPages.ts`, `prefetchManifest.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case                                   | Covered by                         | Status |
| -------------------------------------- | ---------------------------------- | ------ |
| A pinned version that is gone | "says why a game does not ship, a gone pin included"; "says a pinned version that no longer exists is gone, …" (text and select); `http/gameManifests.spec.ts` | ✅ |
| An unknown problem code | same, "Can't be shipped (future)"; `manifestWords.spec.ts` | ✅ |
| The versions list fails to load (editor) | "shows the pins as text and a \"Try again\" when the versions fail to load" | ✅ |
| A manifest load failure other than 404 | "shows the reason with \"Try again\" when the manifest fails to load, …" | ✅ |
| A write while another runs | "sends no second request while a change is running"; "does not start another change while the manifest is read again …" | ✅ |
| A version whose pack is not stored | "says in plain words that a version's files are not stored yet (PACK_NOT_READY), …" | ✅ |
| A pinned version, no manifests named | `InventoryPage.spec.tsx` (the third case) | ✅ |
| A malformed answer | `http/gameManifests.spec.ts` | ✅ |
| Versions of other engines, books, languages | `pinVersions.spec.ts` | ✅ |

## 5. Manual & Exploratory Checklist

Not done: the brief allowed no local stack or server run for this change.

- [ ] Keyboard-only navigation of the selects, "Add game" and "Remove" in a browser
- [ ] Screen reader on the confirmations and toasts
- [ ] Light and dark schemes by eye (the pages use theme tokens and shared components only)
- [ ] Widths of 360px, 768px, 1280px (the games table scrolls in its card)
- [ ] Against the real API (Git Issue #121)

## 6. Results

### Latest gates (fast mode)

Fast mode per commit; no full local run (CI on the pull request is the full run).

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings, at every commit |
| typecheck   | ✅      | `tsc -b`, at every code commit |
| test        | ✅ touched folders + the five whole-tree specs | e.g. `src/features/auth src/app src/build` 3324 passed (T003); `src/features/manifests` 36 passed (T008), 44 passed (T021) |
| build       | ✅ initial JS 138.51 kB gzip | budget 150 kB; 82 chunks, sound chunk graph |

### Coverage

Not measured locally (fast mode); CI's `test:coverage` gate measures it on the pull request.

## 7. Known Gaps & Risks

- Not run in a browser or against the real API; the client is checked against the contract's schemas.
- The contract's `GameManifestEntry` problem items declare only `code`, while the API sends `kind` and `itemId` for
  `pinned-version-missing`; the client reads them (HTTP spec), the contract fixture cannot carry them.
- The mock makes manifests on first read and its Apps tab does not write them; its manifests carry no asset checks.
- The API PRD's traceability rows for R-52 and R-53 still say "none yet (Git Issue #123)"; that is the API repo's to
  update.

## Review (T016 to T021)

The independent review's six findings were fixed as their own tasks: T016 (switched-off line), T017 (`PACK_NOT_READY`),
T018 (stay busy through the conflict reload), T019 (versions read again), T020 (tests that guard both), T021 (pinned
version is gone). Their rows are in section 3.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-18 | Ready |
| Reviewer  |      |      |          |

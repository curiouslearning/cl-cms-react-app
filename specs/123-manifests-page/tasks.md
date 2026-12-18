---

description: "Tasks for spec 123, the Manifests page (React)"
---

# Tasks: Manifests page (Git Issue #123)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/manifests-client.md](contracts/manifests-client.md)

**Prerequisites**: branch `123-manifests-page` from `origin/develop` (`0d7c1d5`); the API's `/api/game-manifests/*`
(#121, on the API's `develop`, unchanged here)

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing (the red result goes in the commit body), then pass on the task's tree.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US6)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(123-manifests-page): <TaskID> <summary>`,
  body `Spec: specs/123-manifests-page/tasks.md#<TaskID>` and `Gates (fast mode): …`, then the `Co-Authored-By`
  trailer.
- Fast mode (the default): lint, typecheck, the touched folders' specs and, for any change under `src/`, the five
  whole-tree specs. No full local run; CI on the pull request is the full run.
- Source comments say "Git Issue 123", never "#" and the number (`styling.spec.ts` reads it as a colour).

## Phase 1: Foundational (client and mock)

- [X] T001 Add the manifests API client and mock:
  - Types in `src/shared/api/types.ts` (data-model.md); `GameManifestsApi` and `CmsApi.gameManifests` in
    `CmsApi.ts`; the guard in `sessionGuard.ts`.
  - `src/shared/api/http/gameManifests.ts` (contract), wired in `createHttpApi.ts`; `createHttpApi.spec.ts` lists the
    five members.
  - `src/shared/api/mock/gameManifests.ts`: `db.gameManifests` (`db.ts`, `seed.ts`), each language's language manifest
    made on first read from `buildLanguageApps` (research R5), checks from the requirements lists, the three writes
    with `expectedVersion` (409 `MANIFEST_CHANGED`), `ENTRY_EXISTS`, `PIN_WRONG_SLOT`, `UNKNOWN_VERSION`; wired in
    `createMockApi.ts`. `mock/catalog.ts`: deleting a pinned version is 409 `VERSION_IS_PINNED` with
    `details.manifests`.
  - Contract snapshot refreshed from the API's `develop` (research R6); fixtures `gameManifestJson` and
    `gameManifestSummaryJson`, mapped in `contractFixtures.spec.ts`.
  - Tests: new `http/gameManifests.spec.ts`, `mock/gameManifests.spec.ts`; `mock/catalog` delete case.

## Phase 2: User Story 1 - See the manifests (P1)

- [X] T002 [US1] Open the Manifests list at `/manifests`: lazy section `src/features/manifests` (loader, lazy pages,
  prefetch target `/manifests`), the `/manifests/*` redirect removed; `ManifestsPage` with the table, loading, error
  with "Try again", empty. Tests: new `ManifestsPage.spec.tsx`; `routes.spec.tsx` (no redirect).
- [X] T003 [US1] Put "Manifests" in the Release group above Publish (icon), the breadcrumb "Release › Manifests", and
  `/manifests` in the accessibility sweep. Tests: `permissions.spec.ts`, `SideNav.spec.tsx`, `breadcrumbs.spec.ts`,
  `prefetch.spec.ts`, `a11y.spec.tsx`.

## Phase 3: User Story 2 - One manifest (P1)

- [X] T004 [US2] Show a manifest at `/manifests/:id`: header, published line, games table (position, title and key,
  Off, parts with pins, not ready, newer version available, ships or problems in words, asset check), the
  cross-check notice, empty, not found, error with "Try again"; `model/manifestWords.ts`. Tests: new
  `ManifestPage.spec.tsx`, `manifestWords.spec.ts`; `a11y.spec.tsx` adds a manifest's address.

## Phase 4: User Story 3 - Move a pin (P1)

- [X] T005 [US3] Version select per part for editors (versions of the part from the content versions, newest first),
  the confirmation, the pin call with `expectedVersion`, the answer shown; cancel keeps the pin; a refusal's message;
  `MANIFEST_CHANGED` reads again; the versions failing to load. Tests: `ManifestPage.spec.tsx`,
  `manifestWords.spec.ts`.

## Phase 5: User Story 4 - Add and remove games (P2)

- [X] T006 [US4] "Add a game" for editors from the available games. Tests: `ManifestPage.spec.tsx`.
- [X] T007 [US4] "Remove" per game for editors, after a destructive confirmation. Tests: `ManifestPage.spec.tsx`.

## Phase 6: User Story 5 - Read only (P1)

- [X] T008 [US5] Contributors: the read-only line on both pages and no control. Tests: `ManifestsPage.spec.tsx`,
  `ManifestPage.spec.tsx`.

## Phase 7: User Story 6 - Pinned versions on Content versions (P2)

- [X] T009 [US6] `useDeleteVersion`: 409 `VERSION_IS_PINNED` names the manifests in an error toast. Tests:
  `InventoryPage.spec.tsx`.

## Phase 8: Polish (living documents)

- [X] T010 PRD: R-52, R-53 delivered by `manifests`; R-19's pinned refusal; fragment `docs/specs/changes/123-prd.md`.
- [X] T011 DEVSPEC: the manifests feature and its client; fragment `123-devspec.md`.
- [X] T012 UISPEC: S36 Manifests and S37 Manifest, the menu row, §6.2 without the redirect, S20's pinned refusal,
  §7 and §9; fragment `123-uispec.md`.
- [X] T013 TESTSPEC: the new specs and their per-section counts; fragment `123-testspec.md`.
- [X] T014 CHANGELOG under Unreleased.
- [X] T015 `test-plan.md` from the template.

## Phase 9: Review fixes

- [X] T016 Fix T004: a switched-off game shows only "Off". Add a muted line under the chip saying the game is switched
  off and can't be switched on from this page yet, with a link to the language's app list for a language manifest;
  UISPEC S37 wording. Tests: `ManifestPage.spec.tsx`.
- [X] T017 Fix T005: versions whose pack is not stored yet are offered and the API refuses them (422 `PACK_NOT_READY`)
  after the confirm. Show a specific plain message for that code, keep the pin unchanged, and state the limit in the
  UISPEC. Tests: `ManifestPage.spec.tsx`.
- [X] T018 Fix T005: on `MANIFEST_CHANGED`, `await reload()` inside the catch so the controls stay busy until the new
  copy is in. Tests: `ManifestPage.spec.tsx`.
- [X] T019 Fix T005: on `MANIFEST_CHANGED`, read the versions to pin again too, with the manifest. Tests:
  `ManifestPage.spec.tsx`.
- [X] T020 Fix T005: tests that a second change while one runs sends no second request, and that the games table stays
  on screen during the conflict reload (they pass on the code of T018; they guard it). Tests:
  `ManifestPage.spec.tsx`.
- [X] T021 Fix T004: a pinned version that no longer exists shows "Pinned version is gone", not "Nothing pinned", in the
  pin text and the select (`pinIsGone` in `manifestWords.ts`); UISPEC S37 wording. Tests: `ManifestPage.spec.tsx`.
- [X] T022 TESTSPEC: `ManifestPage.spec.tsx` 28 blocks and §31.2's 44, with what the review fixes (T016 to T021) check;
  fragment `123-testspec.md`.
- [X] T023 `test-plan.md`: the review fixes (T016 to T021) in the traceability matrix, the edge cases and the gates.

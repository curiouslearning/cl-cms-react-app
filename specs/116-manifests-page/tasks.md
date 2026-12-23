---

description: "Tasks for spec 116, the Manifests page's next part (React)"
---

# Tasks: Manifests page, the next part (Git Issue #116)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/manifests-client.md](contracts/manifests-client.md)

**Prerequisites**: branch `116-manifests-page` from `origin/develop` (`11def32`); the API's `/api/game-manifests/*`
(#121, on the API's `develop` at `dcdd7c1`, unchanged here)

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing (the red result goes in the commit body), then pass on the task's tree.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(116-manifests-page): <TaskID> <summary>`,
  body `Spec: specs/116-manifests-page/tasks.md#<TaskID>`, the red result and `Gates (fast mode): …`, then the
  `Co-Authored-By` trailer.
- Fast mode: lint, typecheck, the touched folders' specs and, for any change under `src/`, the five whole-tree specs.
  No full local run; CI on the pull request is the full run.
- Source comments say "Git Issue 116", never "#" and the number.

## Phase 1: Foundational (client and mock)

- [X] T001 Add `create`, `update`, `remove`, `changeEntry` and `order` to `CmsApi.gameManifests`: types
  (`types.ts`), `CmsApi.ts`, `http/gameManifests.ts` (contract), `mock/gameManifests.ts` with the API's refusals;
  tests in `http/gameManifests.spec.ts`, `mock/gameManifests.spec.ts` and `createHttpApi.spec.ts` (FR-001).

## Phase 2: User Story 1 - Two panels (P1)

- [X] T002 [US1] Two-panel page: `ManifestsPage` becomes the parent of `/manifests` (header, grouped
  `ManifestList`, outlet with `reloadList`), the index child "Choose a manifest from the list.", `ManifestPage` a panel
  with an `h2` header (name, purpose chip, language, version, last change); nested routes in `src/app/routes.tsx`;
  one panel at a time below `md`; `model/manifestList.ts`. Tests: `ManifestsPage.spec.tsx`, `ManifestPage.spec.tsx`,
  `model/manifestList.spec.ts` (FR-002 to FR-004).

## Phase 3: User Story 2 - Create, rename, describe, delete (P1)

- [X] T003 [US2] "New manifest" for editors (dialog: purpose, language, name, description), opening the new one and
  reading the list again (FR-005).
- [X] T004 [US2] "Edit name and description" for editors (FR-006).
- [X] T005 [US2] "Delete manifest" for editors on other manifests only, destructive confirmation (FR-007).

## Phase 4: User Story 3 - Games (P1)

- [X] T006 [US3] "Switch on" / "Switch off" per game; the "can't be switched on from this page yet" line and its test
  go (FR-008).
- [X] T007 [US3] "Rename" per game (dialog; empty resets to the default title) (FR-009).
- [X] T008 [US3] "Move up" / "Move down" per game (FR-010).

## Phase 5: User Story 4 - Assets (P2)

- [X] T009 [US4] "Language library assets delivered" card: `model/deliveredAssets.ts` and `LanguageAssetsCard.tsx`,
  counts by type, what is missing for the manifest's games, the games not checked, failure with "Try again" (FR-011).

## Phase 6: Living documents and wrap-up

- [X] T010 UISPEC: S36 and S37 rewritten for the two panels and the new controls, §7 and §9 rows; fragment
  `docs/specs/changes/116-uispec.md`.
- [X] T011 DEVSPEC: §7.4 and the client table; fragment `116-devspec.md`.
- [X] T012 TESTSPEC: §31.2 and the HTTP and mock rows with the block counts, R-52 and R-53 in §32; fragment
  `116-testspec.md`.
- [X] T013 PRD: R-52 and R-53 delivery notes; fragment `116-prd.md`.
- [X] T014 `CHANGELOG.md` and `specs/116-manifests-page/test-plan.md`.

## Phase 7: Fixes

- [X] T015 Fix T002: the list panel shows no games count, so `gamesText` and its test go (a removed piece of code
  removes its tests).

## Phase 8: Review findings

- [X] T016 Fix T003 to T007 (review M1): the dialog checks run jest-axe on `document.body` while the dialog is open
  (MUI portals it out of `container`): "New manifest", "Name and description", a game's title, the delete
  confirmation, the move-pin and remove confirmations.
- [X] T017 Fix T004 and T007 (review M2): "Name and description" and a game's title close only when the write is done
  (or the manifest was read again on `MANIFEST_CHANGED`); a refusal or an ignored write keeps the dialog open with
  what was typed and shows the reason in it.
- [X] T018 Fix T009 (review M3): the "Language library assets delivered" card reads the asset set again at each new
  version of the manifest, so a game switched, added or removed is counted.
- [X] T019 Fix T009 (review M4): `deliveredAssets` counts a switched-off game as not checked before matching by
  `appId`, as the card's line says; the model test covers it.
- [X] T020 Fix T005 (review M5): after a delete the Manifests page leaves the manifest itself and moves focus to the
  manifests list (`nav`, `tabIndex=-1`), not the page's body.
- [X] T021 Fix T005 (review L1): a delete that ends after the person chose another manifest reads the list again but
  leaves the address alone; only a delete of the manifest still shown goes back to `/manifests`.
- [X] T022 Fix T001 to T008 (review L2): a write answered 404 reads the manifest and the list again, so "This
  manifest doesn't exist." (or what is left of it) shows instead of the old manifest.
- [X] T023 Fix T009 (review L3): the card says the asset set is what the language's visible apps need and its live
  content uses (the API's `getLanguageAssets`), not the visible apps alone.
- [X] T024 Fix T008 (review L4): focus after a move finds the moved game's button by `data-app-key` and `data-move`,
  not by its label, so two games with the same title can't take each other's focus.
- [X] T025 Fix T002 and T009 (review L6): the list rows and the asset card's counts take the theme's `body1` and `h5`
  typography instead of raw font sizes.
- [X] T026 UISPEC after the review: S37's dialogs keep a refusal in them, a 404 reads the manifest again, the delete's
  focus and address, the move's focus by game, and the assets card (switched-on games, read again, live content);
  fragment `docs/specs/changes/116-uispec.md`.
- [X] T027 DEVSPEC after the review: §7.4's writes (done, refused or read again; 404; the dialogs), the delete left by
  `ManifestsPage` with focus on the list, focus by `data-app-key`, and the assets card; fragment
  `docs/specs/changes/116-devspec.md`.
- [X] T028 TESTSPEC after the review (and review L5): §31.2's counts (`ManifestPage.spec.tsx` 48,
  `deliveredAssets.spec.ts` 3) and checks, the dialogs' axe on `document.body`; the fragment
  `docs/specs/changes/116-testspec.md` split into readable lines with the totals, 43 added and 3 removed.
- [X] T029 `test-plan.md` after the review: the review's cases in §4, the totals (43 added, 3 removed) and the size.

## Phase 9: Found in the browser

- [X] T030 Fix T001 and T002 (found in the browser at 1024 px): the page scrolled sideways, the header's actions and
  the games table's last columns off screen, because the manifest panel's grid column took the table's width. One
  panel shows below `lg` (1200 px, as `ListDetailLayout`), the panel's column is `minmax(0, 1fr)`, and the games
  table scrolls sideways in its own region, "Games table", in the tab order (`Table`'s new `label`), its columns kept
  readable (title and key, pins, buttons on one line).
- [X] T031 Fix T009 (found in the browser): on the mock's English language manifest the "Language library assets
  delivered" card said all five games were not checked, because the mock's `requirements.languageAssets` answered an
  empty set with no apps for every language (`deliveredAssets` matches by `appId`, which is right: the API's
  `apps[].appId` and the manifest's are both `<appKey>::<lang>`). The mock now answers as the API does: the check of
  each game of the language manifest that ships, the library items live content points at by key with their files'
  bytes, and `published` for an active language with a game that ships. The card says plainly how many games are
  checked ("Every game of this manifest is checked." when all are), no longer "as the API works them out", and a
  language with no asset set gets only "<language> has no asset set yet.".
- [X] T032 UISPEC after the browser findings: S36's one panel below `lg` and no sideways scroll from 360px, S37's
  "Games table" region and the assets card's sentences; fragment `docs/specs/changes/116-uispec.md`.
- [X] T033 DEVSPEC after the browser findings: §7.4's breakpoint, panel column and "Games table", the assets card,
  `Table`'s `label`, and the mock's language asset set; fragment `docs/specs/changes/116-devspec.md`.
- [X] T034 TESTSPEC after the browser findings: §31.2's counts (`ManifestsPage.spec.tsx` 11, `ManifestPage.spec.tsx`
  50, `deliveredAssets.spec.ts` 4) and checks, section 15's `table` 5, section 14's mock `requirements.spec.ts` 6,
  R-28's note; fragment `docs/specs/changes/116-testspec.md`.
- [X] T035 `test-plan.md` after the browser findings: the cases in §3 and §4, the checks by hand in §5, and the
  totals (49 added, 4 removed).

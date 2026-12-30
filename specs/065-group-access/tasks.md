---
description: "Tasks for Git Issue 65 (web): the Groups screen"
---

# Tasks: Groups screen (Git Issue #65, web, slice 1)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md)

**Tests**: MANDATORY, written first and seen failing.

## Commits

One task = one commit with its code, its tests and its `[X]`: `<type>(065-group-access): <TaskID> <summary>`, body
`Spec: specs/065-group-access/tasks.md#<TaskID>` and `Gates (fast mode): …`. Source comments say "Git Issue 65".

## Phase 1: Setup

None: no dependency and no setting.

## Phase 2: Foundational

- [X] T001 The client: `Group`, `GroupManifest`, `GroupInput`, `GroupChange` in `src/shared/api/types.ts`, `GroupsApi`
  in `CmsApi.ts`, `http/groups.ts`, `mock/groups.ts` with sample groups in `mock/seed.ts`, the session guard, fixtures and
  the refreshed contract snapshot; the mock's manifest delete refuses a listed manifest; the audit log's
  kind of record "Groups". Tests: `http/groups.spec.ts`,
  `mock/groups.spec.ts`, `contractFixtures.spec.ts`, `createHttpApi.spec.ts`. (FR-006 to FR-013, the API's rules)

## Phase 3: User story 1, say which content a group gets (P1)

**Goal**: make a group and give it a manifest. **Independent test**: spec.md, story 1.

- [X] T002 [US1] The page: menu item, route, chunk, icon, prefetch; the notice; the list with search, "Closed" and the
  number of languages; "New group" with the code's check, in `src/features/groups/{index.ts,components/GroupsPage.tsx,
  components/GroupList.tsx,components/GroupDialogs.tsx,model/groupCode.ts,model/groupWords.ts}` and `src/app`. Tests:
  `GroupsPage.spec.tsx`, `groupCode.spec.ts`, `groupWords.spec.ts`, `SideNav.spec.tsx`, `breadcrumbs.spec.ts`,
  `prefetch.spec.ts`, `navLabels.spec.tsx`, `src/test/a11y.tsx`. (FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-011)
- [X] T003 [US1] The chosen group: its facts, the copy button, its languages with links to the manifests, "Edit name and
  description", a changed group loaded again, in `components/GroupPage.tsx`. Tests: `GroupPage.spec.tsx`.
  (FR-004, FR-005, FR-007, FR-010, FR-011)
- [X] T004 [US1] "Give a manifest" and "Take away", in `components/GroupPage.tsx` and `GroupDialogs.tsx`. Tests:
  `GroupPage.spec.tsx`, `groupWords.spec.ts`. (FR-008, FR-009, FR-010)

## Phase 4: User story 2, end a study (P2)

**Independent test**: spec.md, story 2.

- [X] T005 [US2] "Close group" with its confirmation and "Reopen group", in `components/GroupPage.tsx`. Tests:
  `GroupPage.spec.tsx`. (FR-005, FR-009)

## Phase 5: User story 3, not lose what a group uses (P3)

**Independent test**: spec.md, story 3.

- [X] T006 [US3] A refused manifest delete names the groups, with links, in
  `src/features/manifests/components/ManifestPage.tsx`. Test: `ManifestPage.spec.tsx`. (FR-012)

T007, the audit log's kind of record "Groups" (FR-013), is part of T001: `contractFixtures.spec.ts` and
`entryText.spec.ts` refuse a contract snapshot whose kinds the app does not name.

## Phase 6: The browser check and the documents

- [X] T008 `docs/specs/PRD.md`: the web row of R-64, with `docs/specs/changes/65-prd.md`.
- [X] T009 `docs/specs/UISPEC.md`: S41 Groups, the menu, S37's refused delete, S38's kind, the visibility matrix, with
  `65-uispec.md`.
- [X] T010 `docs/specs/DEVSPEC.md`: the route, the client, the feature, with `65-devspec.md`.
- [X] T011 `docs/specs/TESTSPEC.md`: the new spec files, with `65-testspec.md`.
- [X] T012 `CHANGELOG.md` and `specs/065-group-access/test-plan.md`, with what the browser check showed.
  (FR-014, SC-001 to SC-004)

- [X] T013 `src/test/contract/openapi-schemas.json` is taken again from the API branch, so it names the commit.

- [X] T014 `src/features/auth/model/permissions.spec.ts` counts the Groups entry for a contributor. T002 was committed
  with this one test failing; its gate line is wrong about that.

- [X] T015 The full `verify` failed at `npm run size`: the Groups page took its words and panel style from
  `features/manifests`, so its chunk imported that page's lazy chunk. They move to `src/shared/lib/manifestLabels.ts`
  and `src/shared/ui/panel.ts`, with their three tests; the DEVSPEC, TESTSPEC and UISPEC say so.

- [X] T016 The full gates' results: `docs/specs/changes/65-testspec-7.md` and `test-plan.md` section 6.

## Phase 7: The independent review

- [X] T017 A change by someone else no longer closes the name or give dialog: the group is loaded again behind it, the typed
  text or the choice stays, and the next save uses the new version; a group closed meanwhile is named. UISPEC S41,
  DEVSPEC 7.6. Tests: `GroupPage.spec.tsx`.

- [X] T018 While "New group", "Give a manifest" or "Name and description" saves, nothing closes it. UISPEC S41. Tests:
  `GroupPage.spec.tsx`, `GroupsPage.spec.tsx`.

- [X] T019 Tests for one change at a time: a form submitted twice sends one request, and no other change starts while one is
  saved. They pass on the code as it is; each fails with its guard taken out. `GroupPage.spec.tsx`,
  `GroupsPage.spec.tsx`.

- [X] T020 An address whose id is not a UUID (the API's 400) says that the group doesn't exist, and the mock answers it so.
  UISPEC S41. Tests: `GroupsPage.spec.tsx`, `mock/groups.spec.ts`.

- [X] T021 A 404 on a change loads the group again, and a refused give loads the manifests on offer again. UISPEC S41, DEVSPEC
  7.6. Tests: `GroupPage.spec.tsx`.

- [X] T022 A code longer than 32 characters is refused with the rule, no longer cut while it is typed or pasted. UISPEC S41.
  Test: `GroupsPage.spec.tsx`.

- [X] T023 The description is trimmed when it is edited, as when a group is made. UISPEC S41. Test: `GroupPage.spec.tsx`.

- [X] T024 The mock answers a closed group as the API does: 200 when nothing would change, 404 when the manifest to take away
  is not listed. DEVSPEC 7.6. Test: `mock/groups.spec.ts`.

- [X] T025 "No group matches…" is read out, making a group says so in a toast with focus back on "New group", and focus is not
  lost when a group loaded again no longer has the button used. UISPEC S41. Tests: `GroupsPage.spec.tsx`,
  `GroupPage.spec.tsx`.

- [X] T026 `src/app/navLabels.spec.tsx` checks the two addresses of Groups. They pass on the code as it is.

- [X] T027 george's decision of 30 December: a closed group keeps blocking the delete of a manifest it lists. The refusal says
  to reopen the group, take the manifest away and close it again; `spec.md`, UISPEC S37 and S41. Test:
  `ManifestPage.spec.tsx`.

- [X] T028 DEVSPEC 8.1 counts and lists the 27 namespaces; the TESTSPEC rows, the fragments and `test-plan.md` cover T017 to
  T027.

- [X] T029 The full gates after the review: `65-testspec-7.md` and `test-plan.md` section 6.

- [X] T030 Merge `develop` (#178, #40, #182) and take the contract snapshot again from the API branch, which has `develop` merged in
  too; the API's groups are now its DEVSPEC section 43.

- [X] T031 Merge `develop` (#41) and take the contract snapshot again from the API branch: the `groups` tests are now TESTSPEC 31.6.

- [X] T032 The full `npm run verify` on `a98cd04`: all pass; the results are in `test-plan.md` and `docs/specs/changes/65-testspec-7.md`

- [X] T033 Second review, M: a group that cannot be loaded again after a 409 or a 404 stays on screen with the open dialog
  and what was typed, and the message says so. UISPEC S41, DEVSPEC 7.6. Tests: `GroupPage.spec.tsx`.

- [X] T034 Second review, L: DEVSPEC section 29 and the TESTSPEC's list of gaps say axe runs on 29 URLs for each role, as
  `src/test/a11y.tsx` does.

- [X] T035 Second review, L: the heading of a group just made takes the focus when its page has loaded; a group chosen from the
  list leaves it where it was. UISPEC S41, DEVSPEC 7.6. Test: `GroupsPage.spec.tsx`.

- [X] T036 Second review: `test-plan.md` section 7 names the follow-up on a request that hangs. Not built on this branch.

- [X] T037 The full `npm run verify` on `5c48e40`: all pass; the results are in `test-plan.md` and `docs/specs/changes/65-testspec-7.md`.

## Dependencies

T001 → T002 → T003 → T004 → T005; T006 needs T001 only. T008 to T013 last. Nothing runs in parallel: the page's
tasks share its files.

## Implementation strategy

T001 to T004 are the MVP. Stories 2 and 3 follow in order.

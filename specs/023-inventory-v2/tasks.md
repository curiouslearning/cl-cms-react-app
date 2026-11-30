---

description: "Tasks for spec 023, Inventory for Manifest v2 (React)"
---

# Tasks: Inventory for Manifest v2

**Jira**: [CLT-215](https://curiouslearning.atlassian.net/browse/CLT-215)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/editor-api.md](contracts/editor-api.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `claude/clt-215-inventory-v2-185098` from `main` (`3fd5b67`); the API's CLT-206 and CLT-213 on
its `main` (`5f5c811`).

**Tests**: MANDATORY (Constitution III, ticket AC6). Every task writes its `it(...)` cases first, runs them, sees them
fail, then implements (Red → Green).

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit: the task's code, its tests, and its `[X]` in this file. `CI=true npm run verify` passes at
  every commit.
- Subject: `<type>(023-inventory-v2): <TaskID> <imperative summary>`; body line
  `Spec: specs/023-inventory-v2/tasks.md#<TaskID>`; trailer `Refs: CLT-215`.
- A fix to a committed task is a new task with the next free ID that names the task it fixes.

---

## Phase 1: Spec

- [X] T001 Spec artifacts in `specs/023-inventory-v2/` (spec, plan, research, data model, quickstart, contract copy,
  checklist, tasks), one `docs(023-inventory-v2)` commit.

---

## Phase 2: Foundational (the API client; blocks US3 and US4)

- [X] T002 `Engine.cacheable`, `content.setCacheable` and `content.deleteVersion` over HTTP and in the mock (FR-007,
  FR-018; data-model.md).
  - **Red**: `src/shared/api/http/content.spec.ts` — `engines()` decodes `cacheable` and defaults it to `true` when
    absent; `setCacheable('wg', false)` sends `PATCH /api/engines/wg` with exactly `{"cacheable":false}` and resolves to
    the answer's value; `deleteVersion('i1')` sends `DELETE /api/content-items/i1` with no query and resolves
    `{ kind: 'deleted' }` on 204; `deleteVersion('i1', { force: true })` sends `?force=true` and resolves
    `{ kind: 'deleted-live', message }` on 200 and `{ kind: 'deleted' }` on 204; a 409 keeps `code: 'VERSION_IS_LIVE'`
    and `details.liveRevision`. `src/shared/api/http/transport.spec.ts` — `requestOrEmpty` returns `null` on 204 and
    the decoded body on 200. `src/shared/api/mock/createMockApi.spec.ts` — `setCacheable` saves; contributor 403;
    `deleteVersion` removes the item; a live item → 409 `VERSION_IS_LIVE` with `details.liveRevision`; with force it is
    removed and the answer says "Publish again"; contributor 403; unknown id 404; a mock publish makes the newest
    version of every slot live. `src/shared/api/http/createHttpApi.spec.ts` — both methods in the request table.
  - **Green**: `types.ts`, `CmsApi.ts`, `http/dto.ts`, `http/transport.ts`, `http/content.ts`, `mock/catalog.ts`,
    `mock/db.ts`, `mock/seed.ts`, `mock/revisions.ts`, any contract fixture of `Engine`.

---

## Phase 3: User Story 1 - No Manifests in the navigation (P1)

- [X] T003 [US1] Hide the Manifests menu entry and redirect `/manifests*` to `/languages` (FR-001, FR-002).
  - **Red**: `src/features/auth/model/permissions.spec.ts` — no role's nav has `/manifests`; Release keeps Publish.
    `src/app/App.spec.tsx` — `/manifests`, `/manifests/new`, `/manifests/mf-hindi-pilot` land on `/languages` (heading
    Languages) and replace the history entry. Existing specs that navigate through Manifests
    (`signInLanding.spec.tsx`, `App.spec.tsx`, `a11y.spec.tsx`, `prefetch.spec.ts`, layout specs) move to another
    section.
  - **Green**: `permissions.ts`, `routes.tsx`.
- [X] T004 [US1] Hide the Users page's "Auto-add manifest" column and stop loading manifests there (FR-003).
  - **Red**: `src/features/users/components/UsersPage.spec.tsx` — no "Auto-add manifest" column header or control;
    no `manifests.list` call.
  - **Green**: `UsersPage.tsx`.

- [X] T011 Fix T003: the hidden Manifests pages' own specs (`EntryList`, `ManifestEditorPage`, `LanguageChecklist`)
  rendered the whole app at `/manifests/...`, which now redirects, so 25 of them failed (T003's commit went in with
  this gate red). They now mount the pages on their old routes through `src/features/manifests/test/renderManifests.tsx`
  until CLT-221 deletes them.

## Phase 4: User Story 2 - Versions without channels (P1)

- [X] T005 [US2] Remove promote/demote and channel badges; mark the newest version per slot (FR-004 to FR-006).
  - **Red**: `src/features/inventory/model/newestVersions.spec.ts` — one per slot, highest version, ties to the greater
    id, slots separate by kind/engine/book/language. `InventoryPage.spec.tsx` — editors have no promote/demote button;
    no "development"/"production" text; in a slot with v1 and v2 only v2 says "goes live on next Publish".
  - **Green**: `model/newestVersions.ts`, `ItemLine.tsx`, `InventoryPage.tsx`.

## Phase 5: User Story 3 - Offline switch per engine (P1)

- [X] T006 [US3] "Can be played offline" switch for editors, tag for contributors (FR-008 to FR-010).
  - **Red**: `src/features/inventory/components/CacheableControl.spec.tsx` — switch named "Can be played offline for
    <engine>", checked from the value, calls `onChange(next)`; busy → disabled; without `onChange` a tag "Can be played
    offline" / "Online only". `InventoryPage.spec.tsx` — editor turns it off: engine saved `cacheable: false`, toast
    "<engine> can no longer be played offline"; failure keeps the old value with an error toast; contributor sees the
    tag and no switch; axe passes.
  - **Green**: `CacheableControl.tsx`, `InventoryPage.tsx` (rendered next to the orientation control).

## Phase 6: User Story 4 - Delete a bad version (P1)

- [X] T007 [US4] "Delete this version" with confirm, live refusal, "Delete anyway" (FR-011 to FR-016).
  - **Red**: `src/features/inventory/components/InventoryPage.spec.tsx` — editors see "Delete <label> v<N>" per line,
    contributors none; cancel sends nothing; confirm deletes, toast "Version deleted", line gone, next version marked;
    live version: second dialog with the server message and "publish again" wording, "Delete anyway" deletes with force
    and shows the server's "Publish again" message; cancelling the second dialog keeps it; another failure shows its
    message and keeps it; the dialogs pass axe.
  - **Green**: `useDeleteVersion.ts`, `ItemLine.tsx` (delete slot), `InventoryPage.tsx`.

## Phase 7: User Story 5 - Upload page without the old channel (P2)

- [X] T008 [US5] Upload toasts without "(development)"; nothing on the page mentions manifests (FR-017).
  - **Red**: `src/features/upload/components/UploadCards.spec.tsx` — the three success toasts read "<What> uploaded
    (vN). It goes live on the next Publish."; `UploadPage` text has no "manifest" or "development".
  - **Green**: `UploadCards.tsx`.

## Phase 9: QA fixes

- [X] T012 Fix T007: the delete button's accessible name ("Delete Engine runtime v2") did not contain its visible
  label "Delete this version" (WCAG 2.5.3, found by QA). It is now "Delete this version, <label> v<N>".

- [X] T013 Fix T007: after a delete the page re-read the inventory, which showed the loading state, re-mounted the
  tree (closing opened books) and dropped keyboard focus to the page (found by QA). The deleted version now leaves the
  list in place and focus moves to its list, else its book's or engine's summary. Also removes the race where a
  reload started by a delete could overwrite a newer offline-switch save.

- [X] T014 Fix T006 (QA findings): drop the switch's click/key handlers that claimed to stop `<details>` toggling
  (the control sits outside `<summary>`, so they did nothing); rename the test that said "after a reload" but did
  not reload, and add one that opens the page again; pin "one save at a time" with two clicks before a re-render (the
  race QA suspected in the state-based guard does not reproduce, so the guard is unchanged).

- [X] T015 Fix T002 and T007 (QA findings): the mock kept a deleted version's id in the live revision's items;
  tests for the spec's edge case "a 409 that is not `VERSION_IS_LIVE` is an ordinary failure" and for "one delete at
  a time" (a second delete button pressed while a confirmation is open does nothing).

## Phase 8: Polish

- [ ] T009 Update `CHANGELOG.md` (Unreleased, link to the spec).
- [ ] T010 Generate `specs/023-inventory-v2/test-plan.md` (traceability matrix, coverage, verify results).

## Dependencies

T001 → T002 → (T003, T004, T005) → T006 → T007 → T008 → T009 → T010. T006 and T007 depend on T002 and touch
`InventoryPage.tsx` after T005.

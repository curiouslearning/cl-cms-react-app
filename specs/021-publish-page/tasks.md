---

description: "Tasks for spec 021, the basic Publish page (React)"
---

# Tasks: Basic Publish page (live revision and Publish button)

**Jira**: [CLT-211](https://curiouslearning.atlassian.net/browse/CLT-211)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/revisions-api.md](contracts/revisions-api.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `claude/clt-211-publish-page-51d76f` from `main` (`8394c9e`); the API's spec 032 on its `main`.

**Tests**: MANDATORY (Constitution III, ticket AC9). Every task writes its `it(...)` cases first, runs them, sees them
fail, then implements (Red → Green).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1, US2, US3)

## Commits

- One task = one commit: the task's code, its tests, and its `[X]` in this file. `npm run verify` passes at every
  commit.
- Subject: `<type>(021-publish-page): <TaskID> <imperative summary>`; body line
  `Spec: specs/021-publish-page/tasks.md#<TaskID>`; trailer `Refs: CLT-211`.
- A fix to a committed task is a new task with the next free ID that names the task it fixes.

---

## Phase 1: Spec

- [X] T001 Spec artifacts in `specs/021-publish-page/` (spec, plan, research, data model, quickstart, contract copy,
  checklist, tasks), one `docs(021-publish-page)` commit.

- [X] T010 Fix T001: remove the tool state files (`specs/021-publish-page/.omc/`) committed with the spec by mistake.
- [X] T011 Fix T003: don't re-export `readPublishError` from `src/shared/api/index.ts`; import it from
  `@/shared/api/revisionErrors`, as pages import `schemaErrors`. Through the index, the lazy Publish page's use of it
  made the bundler split `@/shared/api` into extra start-up chunks (+1.8 kB gzip initial JS, found in T007).

---

## Phase 2: Foundational (the revisions client; blocks every story)

- [X] T002 The `revisions` API namespace, HTTP client and mock (FR-001, FR-017; data-model.md).
  - **Red**: `src/shared/api/http/revisions.spec.ts` — reads `GET /api/revisions/live` field for field (`live` and
    `running` set; both `null`); publishes with `POST /api/revisions` and decodes the 201 `Revision`; the POST has no
    body, no `Content-Type` and no `Authorization` header and `credentials: 'include'`; a refusal keeps `status`,
    `code`, `details` and the message (a 422 `MISSING_FILES`, a 409 `PUBLISH_RUNNING`). `src/shared/api/mock/revisions.spec.ts`
    — `live()` is the published revision with the highest number and the running one; `publish()` records revision
    N+1 with the counts of active languages and apps; a contributor gets 403; `running` set → 409 `PUBLISH_RUNNING`
    with `details { number, startedBy, startedAt, releasesAt }`; `failNextRevision` throws that refusal once and takes
    a revision number; no active language → 422 `NOTHING_TO_PUBLISH`. `src/shared/api/http/createHttpApi.spec.ts` —
    `revisions.live` and `revisions.publish` in the request table (137 members, 129 requests).
  - **Green**: `src/shared/api/types.ts` (`Revision`, `RevisionState` "`running | published | failed`",
    `RevisionSummary`, `RevisionWarning`, `RunningRevision`, `LiveRevision`, `MissingFile`), `src/shared/api/CmsApi.ts`
    (`RevisionsApi { live(); publish() }`, `CmsApi.revisions`), `src/shared/api/http/revisions.ts`,
    `src/shared/api/http/createHttpApi.ts`, `src/shared/api/mock/revisions.ts`, `src/shared/api/mock/db.ts`
    (`revisions: { list, running, nextFailure }`), `src/shared/api/mock/seed.ts` (one live revision, nothing running),
    `src/shared/api/mock/createMockApi.ts` (`failNextRevision`), `src/test/contractFixtures.ts` (revision JSON),
    `src/shared/api/index.ts` (type exports).

- [X] T003 [P] A typed reader for publish refusals in `src/shared/api/revisionErrors.ts` (data-model.md "Publish
  refusal").
  - **Red**: `src/shared/api/revisionErrors.spec.ts` — each code of the contract table becomes its variant with its
    details narrowed (`MISSING_FILES` → its files, `liveChanged` read as a boolean, `written` as strings); malformed or
    missing details fall back (`revision: null`, `written: []`, `liveChanged: false`) without throwing; an unknown
    code or a plain `ApiError` → `other` with its status; `NetworkError` → `no-answer`.
  - **Green**: `revisionErrors.ts`, exported from `src/shared/api/index.ts`.

- [X] T004 The plain-words model in `src/features/publish/model/publishOutcome.ts` (spec D1 to D3, FR-008 to
  FR-014).
  - **Red**: `src/features/publish/model/publishOutcome.spec.ts` — `describeFailure` for each variant: `live` is
    `changed` for `liveChanged: true` and for `PUBLISH_TAKEN_OVER` with files written or `indexWritten`, with
    `changedCount = written.length`; `unknown` for `no-answer`; `unchanged` for every other case; `PUBLISH_RUNNING`
    names the email and the start; `MISSING_FILES` keeps the files; `V2_INVALID_FILE` is generic and names the
    revision; 503s ask to try again; `other` keeps the server's message. `describeWarning` adds the "few minutes"
    sentence for `CDN_PURGE_FAILED`. `publishedSummary` → "Published revision 4: 2 languages, 3 apps" (singulars too).
  - **Green**: `publishOutcome.ts` (pure TS, exhaustive `switch` with `never`).

---

## Phase 3: User Story 1 - See what is live (P1) 🎯 MVP

**Goal**: the page shows the live revision, its warnings, any running publish, the button for editors only, and none
of the old delivery labels or banner.

**Independent Test**: `PublishPage.spec.tsx` US1 cases against the mock.

- [X] T005 [US1] Rewrite `src/features/publish/components/PublishPage.tsx` (with `LiveRevision.tsx`) to show the live
  status, and hide the delivery banner on `/publish` in `src/app/layout/DeliveryBannerSlot.tsx` (FR-001 to FR-004,
  FR-015, FR-016, FR-019; US1 scenarios 1 to 7).
  - **Red**: `src/features/publish/components/PublishPage.spec.tsx` (replacing the old delivery cases) — live revision
    number, time, publisher and counts; "Nothing published yet"; the CDN warning and its sentence; a running publish by
    an email, the disabled button and "Check again"; contributor: no button; no "Delivery status" region and no
    CMS/PUBLIC text; load failure and "Try again"; the banner link from another page opens the page; axe.
    `src/app/layout/DeliveryBannerSlot.spec.tsx` — the banner shows on other pages and not on `/publish`.
  - **Green**: `PublishPage.tsx`, `LiveRevision.tsx`, `DeliveryBannerSlot.tsx`; the mock control
    `failNextRevisionsRead(message)` (`createMockApi.ts`, `mock/revisions.ts`, `db.ts`, `seed.ts`) for the load
    failure. The Publish button is present for editors (its action lands in T006).

---

## Phase 4: User Story 2 - Publish (P1)

**Goal**: confirm, publish, see the new revision.

**Independent Test**: `PublishPage.spec.tsx` US2 cases.

- [X] T006 [US2] Publish with a confirmation and report success in `PublishPage.tsx` and `PublishResult.tsx` (FR-005
  to FR-007; US2 scenarios 1 to 4).
  - **Red**: cancelling sends nothing; confirming disables the button ("Publishing…") until the answer; success says
    "Published revision 4: 2 languages, 3 apps" and the live card shows 4; a CDN warning on the answer adds the "few
    minutes" sentence; axe on the confirm dialog and on the result.
  - **Green**: `PublishPage.tsx`, `PublishResult.tsx`; the mock control `warnNextRevision(warnings)`
    (`createMockApi.ts`, `mock/revisions.ts`, `db.ts`, `seed.ts`), since the mock never fails a CDN purge itself.

---

## Phase 5: User Story 3 - Understand a failed publish (P1)

**Goal**: every refusal in plain words, with whether the live content changed.

**Independent Test**: `PublishPage.spec.tsx` US3 cases.

- [X] T007 [US3] Show refusals in `PublishResult.tsx` and re-read the status after them in `PublishPage.tsx` (FR-008 to
  FR-014; US3 scenarios 1 to 9).
  - **Red**: missing files listed with app and language plus "The live content did not change."; `PUBLISH_RUNNING`
    names who and when, then the running notice shows; nothing to publish; part-way (`liveChanged: true`) says 1
    language was updated and asks to publish again, with no "did not change"; `PUBLISH_INTERRUPTED` asks to try again;
    a 403 shows the server's message; no answer says the outcome is unknown and the status is re-read; axe on a
    failure.
  - **Green**: `PublishResult.tsx`, `PublishPage.tsx`.

---

## Phase 6: Polish

- [X] T008 Update `CHANGELOG.md` under `## [Unreleased]` (Changed: the Publish page; link to the spec folder).
- [X] T009 Generate `specs/021-publish-page/test-plan.md` from `.specify/templates/test-plan-template.md`: traceability
  of AC1 to AC10 (amended AC3) and every scenario, coverage from `npm run test:coverage`, the latest `npm run verify`.

---

## Phase 7: QA and code review fixes

- [X] T012 Fix T003 and T004: an answer that can't say whether anything was written is "unknown", not "did not
  change" (spec D2 and US3 scenario 9 amended): a 2xx whose body couldn't be decoded, or a 5xx without one of the
  contract's publish codes (gateway timeout, unexpected error). `revisionErrors.ts` (variant `unknown`),
  `publishOutcome.ts`, their specs and a page case in `PublishPage.spec.tsx`.
- [X] T013 Fix T005 to T007 (code review, accessibility): the Publish button is `aria-disabled` while busy (it keeps
  keyboard focus, as the shared `Button` intends) with an in-flight guard against a second publish; the success is
  written into a "Publish result" status region that is always mounted, so it is announced; when "Check again" finds
  the publish over, focus moves to the "Live revision" heading. `PublishPage.tsx`, `PublishResult.tsx`, page spec.
- [X] T014 Fix T006 (code review): after a success the page also reads the status again, so a status read still out
  from an earlier refused publish can't bring the old revision back (spec D4 amended). `PublishPage.tsx`, page spec.
- [X] T015 Fix T005 and T007 (code review): list keys that stay unique when `MISSING_FILES` lists a shared pack once per
  app, or a revision carries the same warning twice. `PublishResult.tsx`, `LiveRevision.tsx`, page spec.
- [X] T016 Fix T002 (code review): the mock records a failed revision and sends `details.revision` only for the
  refusals that create one in the contract (`PUBLISH_TAKEN_OVER`, 422, 503), not for 400/401/403/415 or an injected
  `PUBLISH_RUNNING`. `mock/revisions.ts`, its spec.
- [X] T017 Fix T007 (QA and code review, test gaps): page tests for `V2_INVALID_FILE`, `STORAGE_UNAVAILABLE`,
  `PUBLISH_WRITE_FAILED` without writes and `PUBLISH_TAKEN_OVER` with and without writes (US3 scenarios 5 to 7, until
  now covered only by the model's specs), and that the page reads the status again after any refusal (D4). Tests only:
  they pass on the code as it is. `PublishPage.spec.tsx`.
- [X] T018 Record the QA pass, the code review and the QA re-check in `test-plan.md` (results, traceability of T012 to
  T017, gaps for Miguel), and flag spec D2's narrowing of the hand-off for Miguel.

---

## Dependencies

- T001 → T002 → (T003 ∥ T004) → T005 → T006 → T007 → T008 → T009.
- T004 imports the types of T003, so T003 is committed first.
- US2 and US3 build on the page of US1 (same file), so they run in order.

## Parallel example

```text
T003 src/shared/api/revisionErrors.ts      (with its spec)
T004 src/features/publish/model/publishOutcome.ts (with its spec, after T003's types exist)
```

## Implementation strategy

MVP = T002 + T005 (read-only page). Then T003, T004, T006, T007 add publishing and its outcomes; T008, T009 close.
After T009: an independent QA pass and a code review; their findings become T010 onward.

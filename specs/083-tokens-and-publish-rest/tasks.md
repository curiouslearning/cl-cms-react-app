---

description: "Tasks for spec 083, tokens can't change app-facing content without a person (web)"
---

# Tasks: Tokens can't change app-facing content without a person, web (Git Issue #83)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `083-tokens-and-publish-rest-web` from `origin/develop`; the API contract of branch
`083-tokens-and-publish-rest` (`docs/openapi.yaml`, read only).

**Tests**: MANDATORY. Each task's cases are written first, run and seen failing, then pass on the task's tree.

## Commits

- One task = one commit: `<type>(083-tokens-and-publish-rest): <TaskID> <summary>`, body
  `Spec: specs/083-tokens-and-publish-rest/tasks.md#<TaskID>`, `Refs curiouslearning/cl-cms-express-api#83` and
  `Gates (fast mode): …`.
- Source comments say "Git Issue 83", never "#" and the number.

## Phase 1: Client and mock

- [ ] T001 Decode `mediaDrafts` and the `MediaDraft`; the accept and discard calls; the contract snapshot refreshed
  from the API branch. Tests: `http/library.spec.ts` (or the library DTO spec), `contractFixtures.spec.ts`.
- [ ] T002 The mock's media drafts: kept apart, accept and discard (editors, 409 once reviewed), one seeded pending
  recording draft. Tests: `mock/library.spec.ts`.

## Phase 2: User Story 1 - See and review a media draft (P1)

- [ ] T003 [US1] The words (`model/mediaDrafts.ts`) and the panel's "Waiting for review" section with Accept and
  Discard for editors, refusals, axe and wrapping. Tests: `model/mediaDrafts.spec.ts`, `AssetMediaDrafts.spec.tsx`,
  `AssetDetail.spec.tsx`.

## Phase 3: User Story 2 - Only editors upload (P1)

- [ ] T004 [US2] "Upload content" and `/upload` for editors; the mock's uploads `editor`. Tests: `permissions.spec.ts`,
  `SideNav.spec.tsx`, mock `catalog.spec.ts`, App specs that uploaded as a contributor.

## Phase 4: Documents

- [ ] T005 UISPEC (the library panel's draft section; Upload for editors) and its fragment.
- [ ] T006 DEVSPEC (client, mock) and its fragment.
- [ ] T007 PRD (R-57, R-18 for the web) and TESTSPEC rows, their fragments; CHANGELOG; `test-plan.md`.

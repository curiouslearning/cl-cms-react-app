# Tasks: Build provenance, first part (web)

**Input**: [spec.md](spec.md), [plan.md](plan.md). Tests first. One commit per task.

- [X] T001 [US1] [US2] Client, decoder, mock and fixtures for `content.item` and `content.provenance`; the contract snapshot.
- [X] T002 [US3] The snapshot page at `/library/snapshots/:id`.
- [X] T003 [US1] [US2] The version page at `/inventory/versions/:id`, linked from Content versions.
- [X] T004 PRD: R-66, R-14; fragment.
- [X] T005 DEVSPEC: routes, client, inventory, library, mock; fragment.
- [X] T006 UISPEC: the two screens, S20; fragment.
- [X] T007 TESTSPEC: the new specs and traceability; fragment.
- [X] T008 `CHANGELOG.md`, `README.md` routes and `test-plan.md`.

## After the review (each its own commit, fast mode)

- [X] T009 The Delete tooltip and the mock's refusal name library snapshots, in the API's words; UISPEC S7.
- [ ] T010 The library items on the version page come 50 to a page, with the shared `PagerButton` (the same file as #62 slice 2's).
- [ ] T011 UISPEC, DEVSPEC, TESTSPEC and `CHANGELOG.md`; fragments.

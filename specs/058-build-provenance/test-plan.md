# Test Plan: Build provenance, first part

**Feature**: `specs/058-build-provenance/` | **Branch**: `58-build-provenance` | **Date**: 2026-12-31
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run in light mode; not opened in a browser)

## 1. Scope

- In: the version page, the snapshot page, the link to each, the client, the mock and the fixture.
- Out: what a Publish records and how (the API's TESTSPEC); versions built from a snapshot (#56).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library | `VersionPage.spec.tsx`, `ItemLine.spec.tsx`, `SnapshotPage.spec.tsx` |
| Client and mock | Jest | `http/content.spec.ts`, `mock/revisions.spec.ts`, `contractFixtures.spec.ts` |
| Whole app | Jest, `jest-axe` | `src/app/a11y.<role>.spec.tsx` |

## 3. Traceability Matrix

| Story | Scenario | Spec file and test |
| --- | --- | --- |
| US1 | 1 the link | `ItemLine.spec.tsx` |
| US1 | 2 the upload | `VersionPage.spec.tsx` "shows an upload…" |
| US1, US2 | 3 not recorded | `VersionPage.spec.tsx` "says "Not recorded"…" |
| US1 | 4 no such version | `VersionPage.spec.tsx` "says that no version has the address…" |
| US2 | 1, 2 snapshot, states, items | `VersionPage.spec.tsx` "links each language…"; a rollback: "says when the record is…" |
| US2 | 4 never published | `VersionPage.spec.tsx` "shows an upload…" |
| US3 | 1 the snapshot | `SnapshotPage.spec.tsx` |

## 4. Not automated

- [ ] In a browser at 375 px and 1280 px: the checksum and the fingerprints wrap, and the tables scroll by themselves.
- [ ] Against the real API: a Publish, then the version's page and its snapshot.

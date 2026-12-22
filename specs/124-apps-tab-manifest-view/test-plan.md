# Test Plan: The Apps tab is a view of the language manifest

**Feature**: `specs/124-apps-tab-manifest-view/` | **Branch**: `124-apps-tab-manifest-view-web` | **Date**: 2026-12-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the manifest line (version, state, link) on the Apps tab.
- US2: the Apps tab read-only while the language manifest is in QA.
- US3: a removed or re-added app shows its default title; re-added at the end.
- US4: Reset only for an app that is off or has an edited title; it keeps its place.
- US5: the mock's Apps tab as a view of the mock's language manifest that writes it.
- The client's decoding of `manifest`.

### Out of scope

- The API (its own branch of Git Issue #124, with its own tests).
- Moving pins from the Apps tab, retiring the tab (spec "Left out on purpose").

## 2. Test Approach

| Level                 | Tooling                                         | Location                                                     |
| --------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Behavior (component)  | Jest + React Testing Library + user-event + jest-axe | `src/features/languages/components/LanguageAppsTab.spec.tsx` |
| Domain logic          | Jest (pure `model/` functions)                  | `src/features/languages/model/appRows.spec.ts`               |
| Client and mock       | Jest with `fakeFetch`; the mock API             | `src/shared/api/http/languageApps.spec.ts`, `src/shared/api/mock/languageApps.spec.ts` |
| Static analysis       | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`                          |
| Manual / exploratory  | Not done (see §5)                               | n/a                                                          |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`, arm64), jsdom (automated). No browser run.

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1 | Manifest at version n in a state → the line names both and links `/manifests/<id>` | `LanguageAppsTab.spec.tsx` → "names the language manifest the list is, its version and state, and links it on the Manifests page" | `LanguageAppsTab.tsx` | ✅ Pass |
| US1 | `manifest` present, null or absent → decoded; unknown state refused | `http/languageApps.spec.ts` → "reads the language manifest the list is (Git Issue 124): …" | `http/languageApps.ts` | ✅ Pass |
| US2 | Manifest in QA → no controls, a note says why | `LanguageAppsTab.spec.tsx` → "gives editors no controls while the manifest is in QA, and says why" | `LanguageAppsTab.tsx` | ✅ Pass |
| US3 | Remove an edited app → default title; re-add → at the end with it | `LanguageAppsTab.spec.tsx` → "shows a removed app with its default title, and re-adds it at the end with it"; `appRows.spec.ts` → "shows a removed or re-added app with its default title at once" | `appRows.ts`, mock `languageApps.ts` | ✅ Pass |
| US4 | On with default title → no Reset; off or edited → Reset keeps the place | `appRows.spec.ts` → "can be reset when it is off or has an edited title; …", "shows a reset at once: on, the default title, in the same place"; `LanguageAppsTab.spec.tsx` → "resets an app that is off with an edited title: on, its default title, in its place" | `appRows.ts`, `LanguageAppRow.tsx` | ✅ Pass |
| US5.1 | The list is the manifest's games, then the others as removed, with `manifest` | mock `languageApps.spec.ts` → "lists the language manifest: …" | mock `languageApps.ts` | ✅ Pass |
| US5.2 | A write raises the version, names who; no change keeps it; a game added back at the end with its default title | "writes the language manifest: …", "takes a removed game out with its title, and adds it back at the end with its default title" | mock `languageApps.ts` | ✅ Pass |
| US5.3 | 404 for a key not in the list and a title on a removed app; 400 order; 409 in QA | "answers 404 for an app that is not in the list, and for a title on a removed app", "refuses an order …", "refuses a change of the Apps tab with 409 MANIFEST_IN_QA …" | mock `languageApps.ts` | ✅ Pass |
| US5.4 | A change on the Manifests page shows on the Apps tab | "shows a change made on the Manifests page" | mock `languageApps.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

- An older answer without `manifest` (http spec); a save that fails (unchanged cases, now checked against the mock's
  language manifest version); a language without lang packs (unchanged).

## 5. Manual & Exploratory Checklist

- Not done: no browser run, no run against the real API.

## 6. Results

### Latest gates (fast mode)

Fast mode per commit; no full local run (CI on the pull request is the full run).

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings, at every commit |
| typecheck   | ✅      | `tsc -b`, at every code commit |
| test        | ✅ touched folders + the five whole-tree specs | T001 34 suites, 2942 tests; T002 16, 2565; T003 55, 3146 |
| red first   | ✅      | before the code: 4 suites, 26 of 91 tests failed |

### Coverage

Not measured locally (fast mode); CI's `test:coverage` gate measures it on the pull request.

## 7. Known Gaps & Risks

- Not run in a browser or against the real API; the mock follows the API's DEVSPEC 21.2 and its own scenarios.
- Tests: 9 blocks added, 3 removed (the mock's override-row cases), several rewritten to check the mock's language
  manifest instead of override rows.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-21 | Ready |
| Reviewer  |      |      |          |

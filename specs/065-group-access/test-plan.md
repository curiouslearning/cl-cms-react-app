# Test Plan: Groups screen

**Feature**: `specs/065-group-access/` | **Branch**: `65-group-access-slice1` | **Date**: 2026-12-29
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run and seen in a browser on sample data; the open checks are in section 5)

## 1. Scope

### In scope

- The Groups page, the groups a refused manifest delete names, the audit log's kind "Groups"; client, mock and fixtures.

### Out of scope

- The API's rules (its TESTSPEC section 49). Published files for a group and the lock on a study's manifest (slice 2).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event | `src/features/groups/components/*.spec.tsx`, `src/features/manifests/components/ManifestPage.spec.tsx` |
| Domain logic | Jest | `src/features/groups/model/*.spec.ts`, `src/features/manifests/model/listingGroups.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/groups.spec.ts`, `src/shared/api/mock/groups.spec.ts`, `src/test/contractFixtures.spec.ts` |
| Whole app | Jest, `jest-axe` | `src/app/a11y.<role>.spec.tsx`, `prefetch.spec.ts`, `layout/*.spec.*` |
| Browser | Headless Chromium-based browser, sample data | section 6 |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 the list | `GroupsPage.spec.tsx` "lists every group…" | Pass |
| US1 | AC2 the notice in every state | `GroupsPage.spec.tsx` "says that groups do not reach phones yet…" | Pass |
| US1 | AC3 a new group | `GroupsPage.spec.tsx` "makes a group and opens it", `GroupPage.spec.tsx` "says a group without manifests…" | Pass |
| US1 | AC4 a taken code | `GroupsPage.spec.tsx` "stays open and says so when the code is taken…" | Pass |
| US1 | AC5 giving a manifest | `GroupPage.spec.tsx` "offers every manifest but…" | Pass |
| US1 | AC6 what it takes the place of | `GroupPage.spec.tsx` "says beforehand which manifest…" | Pass |
| US1 | AC7 taking it away | `GroupPage.spec.tsx` "takes a manifest away once confirmed…" | Pass |
| US1 | AC8 a contributor | `GroupPage.spec.tsx` "offers a contributor nothing that changes the group" | Pass |
| US1 | AC9 changed by someone else | `GroupPage.spec.tsx` "keeps the typed text when someone else changed the group…" | Pass |
| US2 | AC1 closing | `GroupPage.spec.tsx` "closes a group once confirmed…" | Pass |
| US2 | AC2 reopening | `GroupPage.spec.tsx` "reopens without asking…" | Pass |
| US3 | AC1 a refused delete | `ManifestPage.spec.tsx` "keeps a manifest groups list…" | Pass |
| US3 | AC2 the audit log | `entryText.spec.ts`, `contractFixtures.spec.ts` | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| No groups; an unknown address; a failed list | `GroupsPage.spec.tsx` | Pass |
| No manifest left to give; it is gone when saved | `GroupPage.spec.tsx` | Pass |
| The group closed by someone else, or the manifest gone, while a dialog is open | `GroupPage.spec.tsx` | Pass |
| A dialog asked to close, or a form submitted twice, while it saves | `GroupPage.spec.tsx`, `GroupsPage.spec.tsx` | Pass |
| The browser refuses the clipboard | `GroupPage.spec.tsx` | Pass |
| A malformed refusal | `listingGroups.spec.ts` | Pass |
| Long names at 375 px | Browser (section 6) | Pass |

## 5. Manual & Exploratory Checklist

- [x] Light and dark at 1440 x 900 and 375 x 812, on sample data
- [ ] Screen reader: the panels' names, the note, the place-of sentence when a manifest is chosen
- [ ] Safari and Firefox
- [ ] SC-001: an editor who has not seen the page makes a group and gives it a manifest in under a minute
- [ ] Against a real API

## 6. Results

In a headless browser (Brave, with outside addresses blocked) on sample data, in light and dark at both sizes: two
manifests made, a group with a long name and a refused then a valid code, a manifest given and then replaced, a refused
manifest delete naming the group, "Take away" opened and cancelled, the group closed, the list after. No console error,
no request to another host, no page wider than the screen; after closing, focus was on "Reopen group". At 375 px the
table of languages scrolls inside its own region, as the games table of a manifest does.

Fast mode for each commit (counts in its `Gates` line).

The full gates (`CI=true npm run verify`), in the gate container (`node:22-bookworm-slim`), on `a98cd04`, after the
independent review's fixes and with `develop` merged up to #41: one run, passed from end to end.

| Gate | Result |
| --- | --- |
| lint, typecheck, build | Pass |
| tests | 301 of 301 suites, 7051 of 7051 tests; coverage 94.86%, 88.19%, 97.06%, 96.5% |
| size | Pass: initial JS 139.39 kB gzip (budget 150 kB), 89 chunks, no cycles |

The browser check above was made before the review's fixes and the merges of `develop`, and was not repeated.

## 7. Known Gaps & Risks

- The API's part must be released first: without it the page can't load groups.
- Nothing checks a name or description for people's details; the hint beside the fields asks not to write them (R-43).
- Follow-up: a dialog can't be closed while its request hangs, as no request of the web client has a time limit. It is
  not changed here: the limit belongs to the client that every feature uses.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |

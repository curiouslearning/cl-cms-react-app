# Test Plan: Manifest states and promote (web)

**Feature**: `specs/122-manifest-states/` | **Branch**: `122-manifest-states-web` | **Date**: 2026-12-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (CI's full run on the pull request pending)

## 1. Scope

### In scope

- US1 the state chips in the Manifests list and header; US2 Promote to QA and Move back to Development with
  confirmations, refusals and focus; US3 a manifest in QA locked, the language manifest's note per state; US4 the mock's
  states, seed, refusals and Publish rule; US5 the Publish preview's drop reason.

### Out of scope

- QA file links (where QA files live is still to settle), a state hint on the Languages Apps tab, the API's own rules
  (its pull request #156 tests them).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (components) | Jest + React Testing Library + user-event + jest-axe | `ManifestPage.spec.tsx`, `ManifestsPage.spec.tsx` |
| Domain words | Jest | `model/manifestStates.spec.ts`, `publish/model/previewWords.spec.ts` |
| Client decoding | Jest + `fakeFetch` | `http/gameManifests.spec.ts`, `http/revisions.spec.ts`, `http/home.spec.ts`, `http/createHttpApi.spec.ts`, `contractFixtures.spec.ts` |
| Mock rules | Jest | mock `gameManifests.spec.ts`, `languageApps.spec.ts`, `revisions.spec.ts` |
| Static analysis | `tsc -b`, oxlint | `npm run typecheck`, `npm run lint` |

**Environments**: Node 22 in `node:22-bookworm-slim` (Docker), jsdom.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1.1 | Each row shows its state | `ManifestsPage.spec.tsx` → "shows each manifest's state in words after its name" | ✅ |
| US1.2 | The header shows purpose and state chips | `ManifestPage.spec.tsx` → "shows the state chip beside the purpose chip" | ✅ |
| US1.3 | The note says what Publish does per state | `manifestStates.spec.ts` → "ships Production as today, ships QA …"; `ManifestPage.spec.tsx` → "says a language manifest in Development is skipped …", "offers an editor no change, says why …" (QA note) | ✅ |
| US2.1, US2.2 | Promote and move back; header, list, toast, focus | `ManifestPage.spec.tsx` → "promotes after a confirmation that says what happens, then moves it back …" | ✅ |
| US2.3 | Cancel sends nothing | `ManifestPage.spec.tsx` → "sends nothing when the person cancels" | ✅ |
| US2.4, US2.5 | None on Production, none for contributors | `ManifestPage.spec.tsx` → "offers neither on a manifest in Production, nor to contributors" | ✅ |
| US2.6 | Refusals in the panel | `manifestStates.spec.ts` → "lists the games the cross-check refused …", "says when no game ships …"; `ManifestPage.spec.tsx` → "lists the games the cross-check refused, with a link …", "says when no game ships" | ✅ |
| US2.7 | A stale state is read again | `ManifestPage.spec.tsx` → "reads the manifest again when its state changed meanwhile" | ✅ |
| US2.8 | One write at a time | The shared `write()` guard, proved once by "sends no second request while a change is running" | ✅ |
| US3.1 | QA offers no change, says why | `ManifestPage.spec.tsx` → "offers an editor no change, says why, and still offers to move it back" | ✅ |
| US3.2 | Production and Development editable | the existing editor specs on English (Production) and the study manifest (Development) | ✅ |
| US3.3 | `MANIFEST_IN_QA` read again | `ManifestPage.spec.tsx` → "reads the manifest again when a change finds it in QA" | ✅ |
| US3.4 | Apps tab refused in QA (mock) | mock `languageApps.spec.ts` → "refuses a change of the Apps tab with 409 MANIFEST_IN_QA …" | ✅ |
| US4.1 | Seed states; later ones Development | mock `gameManifests.spec.ts` → "seeds the three states …", "starts a language added later …" | ✅ |
| US4.2 | Promote and move back rules in order | mock `gameManifests.spec.ts` → "promotes a manifest in Development to QA …", "refuses in the API order …" | ✅ |
| US4.3 | Publish skips Development, QA to Production | mock `revisions.spec.ts` → "skips a language whose language manifest is in Development …" | ✅ |
| US5 | The drop reason in words, decoded | `previewWords.spec.ts`, `http/revisions.spec.ts`, `http/home.spec.ts` → the `manifest-in-development` cases | ✅ |
| SC-003 | axe with each confirmation open | `ManifestPage.spec.tsx` → the promote and move back case (`axe(document.body)` twice); the page stays in `SECTIONS` | ✅ |
| SC-004 | No sideways scroll at 360 to 1440 px | Manual (§5): jsdom has no layout; chips and actions sit in wrapping flex rows | ⏳ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Unknown state refused | `http/gameManifests.spec.ts` → "reads each manifest's state … and refuses a state the contract doesn't name" | ✅ |
| Cross-check without details, or naming a gone game | `manifestStates.spec.ts` → "lists the games the cross-check refused …" | ✅ |
| QA refused before the version | mock `gameManifests.spec.ts` → "refuses every change of a manifest in QA …" | ✅ |
| Apps tab before the manifests are first read | mock `languageApps.spec.ts` | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Layout at 360, 768, 1024 and 1440 px: the header's chips and actions wrap, no sideways page scroll
- [ ] Keyboard: Promote, confirm, focus lands on Move back; Escape cancels and returns focus
- [ ] Chips readable in light and dark (tones from the checked status palette)
- [ ] Screen reader announces the refusal alert

## 6. Results

Fast mode at every task commit (lint, typecheck, the touched folders' specs and the five whole-tree specs); the last
runs: `src/features/manifests` 12 suites, 2504 passed (T006); `src/shared/api` + `src/features/publish` 77 suites, 3542
passed (T003); `npm run specs:check -- --base origin/develop` ok. The full run (`npm run verify` with coverage, build and
size) is CI's `verify` on the pull request, not run locally (AGENTS.md section 6).

## 7. Known Gaps & Risks

- The contract snapshot comes from the API's unmerged pull request #156: release the two together (decision 2).
- The QA file location and its reading contract are still to settle with the parent app team (decision 4).
- A Languages Apps tab change refused in QA shows the API's reason only; a state hint there is a later step.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | agent | 2026-12-21 | Ready for review |
| Reviewer | | | |

# Implementation Plan: Manifest states and promote (web)

**Branch**: `122-manifest-states-web` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

## Summary

Decode the manifest `state`, add `promote` and `demote` to `CmsApi.gameManifests`, give the mock the API's state rules
and seed data in three states, show a state chip in the Manifests list and header, add "Promote to QA" and "Move back
to Development" with confirmations, refusals in the panel and focus handling, lock a QA manifest's changes with a note,
and name the new Publish preview drop reason.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19 · **Dependencies**: MUI, React Router 7; no new dependency ·
**Testing**: Jest, React Testing Library, user-event, jest-axe, `fakeFetch`, the contract fixture check ·
**Constraints**: only routes of the API's `docs/openapi.yaml` at API pull request #156; theme tokens; one write at a
time; layout from 360 px with no sideways page scroll.

## Constitution Check

- I Strict types: `GameManifestState` union, exhaustive switches. II Features: everything in `src/features/manifests`
  and `src/shared/api`; Publish's words in `src/features/publish/model`. III Tests first, colocated, each rule once at
  its lowest layer. V `StatusChip`, `Notice`, `Button`, `useConfirm`. VI axe on the new dialogs; focus returned or moved.
  VII No new state library; no new lazy boundary. IX No dependency. Pass.

## Design (research and data model)

- **R1 Client**: `summaryFields.state = oneOf(GAME_MANIFEST_STATES)`; `promote`/`demote` send
  `POST …/promotion|demotion` with `{ expectedVersion }` and decode the manifest. `sessionGuard` wraps the namespace
  already (new members included).
- **R2 Contract snapshot**: `node scripts/contract/refresh-schemas.mjs --api <API worktree>` (the API worktree has no
  `node_modules`; the script is run with a temporary `yaml` resolution, its output only the snapshot JSON). Fixtures
  gain `state`.
- **R3 Mock**: `GameManifestRecord.state`; `MockDb.manifestChangeOver` (the states the start-up change-over gives,
  `null` once run: later language manifests start in Development); seed `{ 'haitian-creole': 'qa', hi: 'development',
  zu: 'development' }`, others Production. `assertChangeable` (409 `MANIFEST_IN_QA`, `details.state`) before the version
  check on every write; the Apps tab's writes refuse when the language manifest is in QA. Promote: state
  (`MANIFEST_NOT_IN_DEVELOPMENT`), version, cross-check over visible games (`CROSS_CHECK_FAILED`, `details.games`),
  `NOTHING_TO_PROMOTE`. Demote: state (`MANIFEST_NOT_IN_QA`), version. Publish: `currentApps` skips languages whose
  language manifest is in Development; `diff` gives `manifest-in-development`; a recorded publish moves the published
  languages' QA language manifests to Production.
- **R4 Words** (`model/manifestStates.ts`): `stateLabel(state)` (label, tone); `publishNote(state, language)`;
  `promoteRefusal(error, entries)` → `{ text, games }` or null; the confirmation texts.
- **R5 Page**: `ManifestPage` `write()` gains an `explain` hook and treats `MANIFEST_IN_QA`,
  `MANIFEST_NOT_IN_DEVELOPMENT`, `MANIFEST_NOT_IN_QA` like `MANIFEST_CHANGED` (message, read again). A `refusal` state
  holds the panel's alert. `canChange = editable && state !== 'qa'` gates every change control. Focus after a state
  change: a ref set before the write names the button to focus; an effect on `manifest` focuses it (as moves do).
- **R6 Publish**: `RevisionDropReason` gains `manifest-in-development`; `previewWords.DROP_REASONS` gives "its language
  manifest is in Development"; the Home decoder accepts it.

## Project Structure

```text
src/shared/api/{types.ts,CmsApi.ts}
src/shared/api/http/{gameManifests.ts,revisions.ts,home.ts}(+ specs)
src/shared/api/mock/{db.ts,seed.ts,gameManifests.ts,languageApps.ts,revisions.ts}(+ specs)
src/test/{contractFixtures.ts,contract/openapi-schemas.json}
src/features/manifests/model/manifestStates.ts (+ spec)
src/features/manifests/components/{ManifestList.tsx,ManifestPage.tsx}(+ specs)
src/features/publish/model/previewWords.ts (+ spec)
```

## Complexity Tracking

None.

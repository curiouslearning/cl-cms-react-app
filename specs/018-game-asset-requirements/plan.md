# Implementation Plan: Game asset requirements (front end)

**Branch**: `clt-129` (from `main` at `53a0fa5`) | **Date**: 2026-11-18 | **Spec**: [spec.md](spec.md)

**Jira**: [CLT-129](https://curiouslearning.atlassian.net/browse/CLT-129)

**Input**: [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/game-asset-requirements-contract.md](contracts/game-asset-requirements-contract.md). This plan describes the
code built for CLT-129 before the spec was written; tasks.md records it as delivered (T003) and lists what is left
before merge.

## Summary

A new lazy feature, `src/features/requirements/`, with three pages under `/inventory/requirements`: results (pick a
game, a book and a language; the API's check as a table), versions (history, activation, change log) and an admin-only
builder modelled on the schema builder (rule cards, number-field errors, dry run, save with `baseRevision`, download and
import of `asset-requirements.json`, an unsaved-edits guard). The API client gains `CmsApi.requirements` (HTTP and
mock) and the `requirements` notice on engine and core uploads, which the upload cards show. No new dependency.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, Vite; Node 22 in Docker (no host Node)

**Primary Dependencies**: existing MUI, `react-router`; none added

**Storage**: N/A

**Testing**: Jest + React Testing Library + `user-event` + `jest-axe`, colocated specs; page specs against the mock API;
HTTP client specs against a fake `fetch` with contract-shaped bodies

**Target Platform**: the CMS web app (`cl-cms-react-app`)

**Project Type**: web application (front end)

**Performance Goals**: the three pages are lazy; the start-up bundle is 137.85 of 150 kB gzip (2026-11-18)

**Constraints**: WCAG 2.2 AA; theme tokens only; per-component MUI imports; features import each other through
`index.ts` only

**Scale/Scope**: 3 pages, 2 changed upload cards, 1 button; up to 100 rules per list

## Constitution Check

| Principle | Status |
|---|---|
| I Strict types | PASS after T006. Requirement types are unions decoded from `unknown`; the check's catalogue is handled exhaustively (`never` in every `switch`). The builder's selects and the mock's import still cast; T006 replaces the casts with type guards |
| II Feature-driven | PASS. Pages and model in `features/requirements` (public `index.ts`: the three pages); the upload feature links to the versions page by path, not by import; the client in `shared/api` |
| III Colocated tests | OPEN until T004 and T007. Specs exist for the model, the upload rules and cards, the upload client and the requirements routes (T003); the three pages, the requirements decoders and the mock are T004 and T007 |
| IV Green build | PASS. `npm run verify` passes on the branch (2026-11-18) |
| V MUI + one theme | PASS. Shared primitives only (`Notice`, `Badge`, `Table`, `SectionCard`, `NativeSelect`); no new colours |
| VI Accessibility | OPEN until T005. Labels on every field, `aria-expanded` toggles, errors tied to fields, alerts for refusals, focus-managed confirm dialogs; the three routes join `src/app/a11y.spec.tsx` in T005 |
| VII Simplicity and performance | PASS. `useAsync` per page; no state library; the feature is a lazy section (`loadRequirements`) |
| VIII Spec-driven | DEVIATION for T003 (Complexity Tracking): the code came first, by design of the ticket's workflow, and the spec was written from it |
| IX Dependencies | PASS. None added |

## Dependencies (AGENTS.md §2)

None.

## Project Structure

### Documentation (this feature)

```text
specs/018-game-asset-requirements/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/game-asset-requirements-contract.md   # identical in cl-cms-express-api specs/027
├── tasks.md
├── checklists/requirements.md
└── test-plan.md                                    # T008
```

### Source Code

```text
src/shared/api/types.ts                  Requirement* types, RequirementCheckStatus, RequirementsUploadNotice, PackageUploadResult
src/shared/api/CmsApi.ts                 RequirementsApi; uploadEngine/uploadCore return PackageUploadResult
src/shared/api/http/requirements.ts      decoders and the nine calls per scope (+ createHttpApi.ts wiring; spec: T007)
src/shared/api/http/uploads.ts           the `requirements` notice decoder (+ uploads.spec.ts)
src/shared/api/mock/requirements.ts      versions, activation, log, merge, no-requirements (+ createMockApi.ts wiring)
src/shared/api/mock/catalog.ts           engine and core uploads answer `{ outcome: 'none' }`
src/shared/api/sessionGuard.ts           guards the requirements calls
src/features/requirements/
├── index.ts                             RequirementsPage, RequirementVersionsPage, RequirementsBuilderPage
├── model/requirements.ts (+ spec)       paths, labels, rule drafts and their checks, descriptions, waitingVersion,
│                                        describeOrigin, uploadedBooks
└── components/
    ├── RequirementsPage.tsx (spec: T004)            results
    ├── RequirementVersionsPage.tsx (spec: T004)     versions, activation, change log
    ├── RequirementsBuilderPage.tsx (spec: T004)     the builder
    └── RequirementTables.tsx                        CheckResultTable, RulesTable (covered by the page specs)
src/app/routes.tsx, src/app/pages/lazyPages.ts, sectionLoaders.ts   the three routes, lazy, builder behind RequireRole admin
src/features/inventory/components/InventoryPage.tsx                 the "Asset requirements" button
src/features/upload/model/uploadRules.ts (+ spec)                    requirementsOutcome, requirementVersionsLink
src/features/upload/components/UploadCards.tsx (+ spec)              the note under the engine and core buttons
src/app/a11y.spec.tsx                                                the three routes (T005)
CHANGELOG.md                                                         T008
```

## Design

### Pages and data

| Page | Loads | Writes |
|---|---|---|
| Results | `content.engines()`, `content.inventory()` (uploaded books), the pickable languages; `requirements.check(scope, language)`; `requirements.versions()` of the game's and the book's list (waiting notes) | nothing |
| Versions | `requirements.versions(scope)`, `requirements.log(scope)`; `requirements.version(scope, n)` on "Show rules" | `requirements.activate(scope, n)` |
| Builder | `requirements.versions(scope)`, then `requirements.version(scope, from or latest)`; for a game with none, `requirements.get(scope)` (404 → empty); the pickable languages | `dryRun`, `save`, `importFile`; download builds the file locally |

The scope is the path's `:engine` and the `?book=` query. The results page's language comes from `?language=`, else
`useCurrentLanguage()` (the header), else the first pickable language.

### Model (`model/requirements.ts`, pure)

`builderPath`, `versionsPath`, `resultsPath`, `useScope` (the one hook, reading the route), `scopeName`, the label maps
(`ASSET_TYPE_LABELS`, `SOURCE_LABELS`, `STATUS_BADGES`), `RuleDraft` with `emptyDraft`, `draftOf`, `draftProblems` and
`ruleOf`, `requirementsFile`, `describeChecks`, `describeNeeded`, `describeFailure`, `describeFilter`, `describeOrigin`,
`waitingVersion` and `uploadedBooks`.

### Upload cards

`uploadRules.ts` turns the notice into `{ tone, text }` (`requirementsOutcome`) and builds the versions link
(`requirementVersionsLink`, the requirements route written out, because features link by path). `UploadCards.tsx`
keeps the last notice per card and renders it with `Notice` (`alert` for refusals, `note` otherwise).

## Gaps to close before merge

No behaviour changes; each is an open task in tasks.md:

| Today | Before merge | Principle | Task |
|---|---|---|---|
| No specs for the three pages | `RequirementsPage.spec.tsx`, `RequirementVersionsPage.spec.tsx`, `RequirementsBuilderPage.spec.tsx`, each acceptance scenario an `it(...)` | III | T004 |
| The three routes are not in `a11y.spec.tsx` | Added, zero violations, dialogs open included | VI | T005 |
| The builder's selects cast their value (`as RequirementAssetType`, `as RequirementSeverity`, `as RuleDraft['audio']`), and the mock's import casts its rules | Type guards over the option lists, as the upload page does (`ORIENTATIONS.find`); the mock's import decodes the rules | I | T006 |
| No specs for the requirements decoders and the mock's requirements | `http/requirements.spec.ts`; the mock's requirements in `createMockApi.spec.ts` | III | T007 |
| No CHANGELOG entry, no test plan | `CHANGELOG.md` under `[Unreleased]`; `test-plan.md` | Delivery Artifacts | T008 |

## Known limitations (not requirements of this spec)

1. The mock's check reports 0 matching items for every rule (it doesn't read the mock library), and the mock has no
   built-in draft.
2. After a stale save, the builder shows the API's message; there is no "keep my edits or load the latest" choice, as
   the schema builder has.
3. Importing a file while the form has unsaved edits doesn't ask first.
4. The app's side menu doesn't ask before leaving with unsaved edits (the router can't block it).
5. Renaming a game rule's key while a book uses it gives no warning.
6. A refused ZIP file leaves no trace on the requirements pages once the upload card's note is gone.
7. The dry run's language starts at English; it doesn't follow the header.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
|---|---|---|
| The implementation is one commit (T003), made before its page specs (Principles III and VIII) | CLT-129 was built first, one piece at a time with the product owner, to find out what the spec should say; the spec was written from the finished code | Splitting it afterwards, or rebuilding it task by task from the spec, would redo finished and tested work; T004 to T007 add the missing specs instead |

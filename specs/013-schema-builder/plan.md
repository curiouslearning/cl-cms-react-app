# Implementation Plan: CMS Schema Builder

**Branch**: `013-schema-builder` | **Date**: 2026-10-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-schema-builder/spec.md`; contract **v5**
[contracts/schema-builder-contract.md](./contracts/schema-builder-contract.md) (amended 2026-10-22 for the requirement
change: active schema version, content versions, launch preview, local ports).

## Summary

Admins design an app's content schema in a builder (a tree over the contract's `cms-definition/1`), checked live by the
server's debounced check endpoint, with a live preview rendered by the existing content form; saves create immutable
versions with a server-suggested version number and specific handling of every 409/422. JSON Schemas are imported into
the builder (upload or one-time fetch). The content form gains a strict reference picker for `x-cms-ref`; contents show
outdated flags with a per-content re-resolve; phonics pages show where an item is used and explain refused deletes.
Everything is built against an in-memory mock that implements contract §2–§9 faithfully (research R2) and an HTTP
client for the same endpoints.

**v5**: saving a schema version no longer activates it (except an app's first); admins see a version's readiness and
activate it, or switch back (R17). The builder edits from the latest version (R18). Contents have content versions per
schema version: the content page gets a schema-version switcher, "Create version for X" (prepare → edit → save) and a
history (R19); flags are per content version, and Launch depends on the public status (R13). The dev server moves to
5712 with the API on 5713 (R21). The mock compiler is fixed to the pinned §5.1/§5.3 output (R22).

**Order**: the builder UI (US1) comes right after the schema-version endpoints it needs, before content versions and
activation, so the builder can be tried in mock mode early (checkpoint after T019).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict), React 19

**Primary Dependencies**: MUI 9, react-router 7 (library mode), rjsf 6 (`@rjsf/mui`, `@rjsf/validator-ajv8`), Ajv 8
(2020). No new dependency (research R16).

**Storage**: none in the browser (unsaved builder edits live in page state, research R10); the mock keeps its data in
memory.

**Testing**: Jest 30 + jsdom, React Testing Library, user-event, jest-axe; colocated `*.spec.ts(x)`.

**Target Platform**: evergreen browsers (Chrome/Edge/Firefox/Safari), served by the existing Caddy image.

**Project Type**: single-page web app (frontend only).

**Performance Goals**: initial JS ≤ 150 kB gzip (currently 135.97 kB); the builder, versions pages and preview load
with the Apps section and the editor chunk. A check is sent at most once per 400 ms of editing.

**Constraints**: the server is the only source of problems, suggestions, compiled schemas, readiness and content
flags (U4, U11, U12); keyboard-only
operation of every builder action (U5); WCAG 2.2 AA.

**Scale/Scope**: definitions up to 5,000 nodes / 200 definitions (contract limits); FTM 2.1.0 (~60 nodes) is the
reference case. ~14 new components, 4 new routes (the content page gains `?schemaRevision=`), ~12 mock modules. Dev server on port
5712, API proxy target `http://localhost:5713` (contract §12).

## Constitution Check

| Principle | Check |
|---|---|
| I. Strict types | Definition types are discriminated unions handled exhaustively; HTTP answers decoded (no casts); `details` decoded from `unknown`. |
| II. Feature architecture | All UI in `src/features/apps/` (builder, pages, editor); pure tree logic in `model/definition/`; `UsageList` in `shared/ui` (two consumers: graphemes, words); API types/clients/mock in `shared/api`. No deep imports. |
| III. Colocated behaviour tests | Each acceptance scenario maps to an `it(...)` next to the component or module; mock modules tested through inputs/outputs; the mock is the edge (Principle III). |
| IV. Green build | `npm run verify` at every commit, in `node:22-bookworm-slim`. |
| V. MUI + theme | MUI per-component imports; colours from the theme (severity colours from `palette.error/warning/info`). |
| VI. Accessibility | Every new page and dialog has a `jest-axe` test; tree actions are buttons with names naming the field; focus kept after moves (R6). |
| VII. Simplicity & performance | No new library, no global state; builder and content-version state is local to their pages; lazy chunks unchanged (Apps section + editor chunk). |
| VIII. Spec-driven | This spec/plan/tasks; one commit per task. |
| IX. Dependencies | None added. |

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/013-schema-builder/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md · tasks.md · test-plan.md (last)
├── checklists/requirements.md
└── contracts/schema-builder-contract.md   # verbatim copy of contract v4 (authoritative)
```

### Source Code

```text
src/shared/api/
├── types.ts · CmsApi.ts · errors.ts · schemaErrors.ts(+spec)
├── http/ apps.ts · schemas.ts(+spec) · graphemes.ts · words.ts · dto.ts · transport.ts
└── mock/
    ├── apps.ts · schemas.ts(+spec) · lexicon.ts · db.ts · seed.ts · seedApps.ts(+spec)
    ├── fixtures/ftm-definition.json
    ├── contentVersions.ts(+spec)   # v5: content versions, live/served, flags, prepare, public status
    └── schema/ shape.ts · pattern.ts · semver.ts · compile.ts · cmsDefs.ts · importer.ts · checks.ts · guardrails.ts
               · versioning.ts · references.ts · canonical.ts · pointer.ts   (each with a spec)
src/shared/ui/usage-list.tsx(+spec)
src/features/apps/
├── model/definition/ tree.ts · fields.ts · nodes.ts · problems.ts · semver.ts  (+specs)
├── builder/ SchemaBuilder.tsx · FieldTree.tsx · NodeEditor.tsx · ProblemSummary.tsx · VersionPanel.tsx
│            · ImportDialog.tsx · PreviewPanel.tsx · useSchemaCheck.ts  (+specs)
├── versions/ ActivationPanel.tsx · ActivationHistory.tsx · ContentVersionSwitcher.tsx · ContentVersionHistory.tsx (+specs)
├── components/ SchemaBuilderPage.tsx · SchemaVersionsPage.tsx · SchemaVersionPage.tsx · AppFormPage.tsx
│               · AppDetailPage.tsx · AppListPage.tsx · ContentsTable.tsx · ContentFormPage.tsx · SchemaViewer.tsx
└── editor/ CmsRefField.tsx(+spec) · cmsOptions.tsx · schemaTools.ts · DocumentForm.tsx · CollectionField.tsx
src/features/graphemes/components/ GraphemeDetailPage.tsx · SoundsSection.tsx
src/features/words/components/ WordDetailPage.tsx
src/app/routes.tsx · pages/lazyPages.ts
vite.config.ts · .env.example · README.md   # ports 5712 / 5713 (§12)
```

**Structure Decision**: the existing feature layout; the builder is a sub-folder of `apps` (research R1).

## Complexity Tracking

None.

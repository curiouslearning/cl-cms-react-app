# Research: CMS Schema Builder

Technical decisions for [spec.md](./spec.md). U1–U10 are the user's decisions; R1–R16 implement them against
[contract v4](./contracts/schema-builder-contract.md).

## R1. Where the code lives

**Decision**: everything stays in the existing `apps` feature, which already owns apps, contents, the schema viewer
and the document editor:

- `src/features/apps/model/definition/`: pure TypeScript over the definition tree: pointers, node factories, field
  operations (add, delete, move, indent, outdent, type change), definition rename, problem placement, semantic-version
  comparison for the version hint.
- `src/features/apps/builder/`: the builder components (tree, node editor, problems, version panel, import dialog,
  preview) and its hooks (debounced check).
- `src/features/apps/components/`: pages: `SchemaBuilderPage` (`/apps/:id/schema`), the new-app page (reworked
  `AppFormPage`), `SchemaVersionsPage` (`/apps/:id/schema/versions`), `SchemaVersionPage`
  (`/apps/:id/schema/versions/:revision`).
- `src/features/apps/editor/`: the reference picker (`CmsRefField`) next to the existing `x-cms-source` picker.
- `src/shared/ui/usage-list.tsx`: the "Used in" list, shared by the graphemes and words features (two consumers).
- `src/shared/api/`: DTO types, the HTTP client (`http/schemas.ts`, additions to `apps.ts`, `graphemes.ts`,
  `words.ts`), the error `code`/`details`, and the mock (`mock/schema/`).

Why: the builder's preview needs the document editor (same feature), and versions are about an app. A separate
`schema-builder` feature would have to import the apps editor's internals, which the constitution forbids.

## R2. The mock reimplements the server's schema logic

**Decision**: `src/shared/api/mock/schema/` holds a faithful in-memory implementation of contract §2–§9, split like the
API's own plan (research R1 of API 017): `shape.ts` (400 `VALIDATION_ERROR` with Zod-style paths), `checks.ts`
(structural errors and `DEFINITION_UNUSED`), `guardrails.ts` (depth, nested object lists, cycles), `pattern.ts` (the
§3.3 ReDoS check), `compile.ts` (authoring and public schemas), `versioning.ts` (semantic versions, the §3.4
comparison and the save rules), `importer.ts` (§4), `references.ts` (collect, project, resolve, outdated). The content
check uses **Ajv 2020** (already a runtime dependency) with the contract's keywords, as the server does.

Why: U4 says the UI and the server must always agree; the frontend shows the server's problems only. To try the
builder with the mock, the mock must produce the same problems, suggestions and refusals as the contract defines,
including the FTM 2.1.0 warning table (§3.2), which is a test here.

The mock is loaded on demand (`createApi`), so none of this reaches the start-up bundle or the HTTP build's sections.

Alternatives: a thin mock answering canned results (rejected: nothing to try in the browser, no test of the builder
against realistic answers); compile/check in the browser for the builder itself (rejected: U4, two implementations
that could disagree with the server).

## R3. Error codes and details on `ApiError`

**Decision**: `ApiError` gains `code: string | null` and `details: unknown` from the envelope
(`{ error: { code, message, details } }`). Typed readers in `src/shared/api/schemaErrors.ts` turn a caught error into a
discriminated union for the save endpoint (`definition-invalid` with problems and suggestion, `revision-conflict` with
`currentRevision`, `version-taken` with `revision`, `version-not-greater` with `currentSchemaVersion` and `suggested`)
and for `REFERENCED` (`contentCount`), decoding `details` with the existing decoders. `ValidationIssue` gains an optional
`code` (`CONTENT_INVALID` reference issues). The mock throws the same `ApiError`s.

Why: the existing transport keeps only the message and the issue list; the builder must tell three 409s apart
(contract §7.2).

## R4. The debounced check: latest wins, problems tied to their definition

**Decision**: `useSchemaCheck(appId, definition)` waits 400 ms after the last change, then calls `check`. Each request
carries a sequence number; only the latest request's answer is kept, together with the definition object it was about.
Problems, the suggestion and the preview schema are shown only when that definition **is** the current one (reference
equality: every edit makes a new immutable tree), else the status reads "Checking…". A failure keeps the last result
hidden and offers Retry.

Why: U4 ("the UI and the server always agree"): a problem must never point at a row that changed since.

## R5. Rows, pointers and problem placement

**Decision**: every node of the tree is addressed by its JSON Pointer in the definition document, the same form as a
problem's `at` (`/root/fields/2/node/items`, `/definitions/stone`). The tree component renders rows for fields, the
root, array items, map values and named definitions. A problem goes to the row with the **longest pointer that is a
prefix** of its `at` (so `/root/fields/3` or `/root/fields/3/key` lands on the field's node row, a union option's on
the union). Problems that land nowhere are listed in the summary only. Selecting a summary entry selects and focuses
its row.

## R6. Reordering with stable focus (U5)

**Decision**: field operations are pure functions that move the same `Field` object (no copy), so a `WeakMap<Field,
string>` gives each field a stable React key across moves. After a move the builder asks the moved row to focus the
button that was used (or the row's select button when that button is now disabled). Indent targets the field above
when its node (through array items) is an object or a map; outdent moves the field after its enclosing field. A field
cannot be indented into a `ref` (the definition is edited in its own section).

## R7. The reference picker as an rjsf field

**Decision**: the content form passes `fields={{ ObjectField: CmsObjectField }}`. `CmsObjectField` renders
`CmsRefField` when the (already `$ref`-resolved) schema has an `x-cms-ref` array of known kinds, and rjsf's default
`ObjectField` (from `getDefaultRegistry()`) otherwise. `CmsRefField` is an MUI `Autocomplete` **without** `freeSolo`:
options are built from the content language's graphemes and words already loaded by `CmsOptionsProvider` (extended to
load them when the schema uses `x-cms-ref`), grouped Graphemes / Words / Sounds, value `{ type, id }`. Its errors come
from the field's `errorSchema.__errors`, where issue routing already puts a problem whose pointer is the reference
object. `x-cms-ref` is registered in both Ajv setups (rjsf validator and the browser check).

Why: an override of `ObjectField` keeps the authoring schema as the server compiled it (no uiSchema paths to compute,
works inside arrays, maps and collection items).

## R8. Preview

**Decision**: the builder lazily loads the editor chunk (rjsf, Ajv) for the preview, like the content page (Suspense
plus the section's error boundary). The preview mounts `DocumentForm` inside `CmsOptionsProvider` with no language,
keyed by the compiled schema, with a fresh validator per schema; its document starts from the schema's defaults and is
kept while the schema changes (rjsf drops what no longer fits).

## R9. Revision conflicts ("reload and merge")

**Decision**: on 409 `SCHEMA_REVISION_CONFLICT`, the builder loads the current version and offers **Keep my edits**
(the base revision becomes the current one; the next check compares with it, so the change list shows what saving would
change, including undoing the other admin's work) or **Load revision N** (replace the tree, after confirmation). No
node-level merge (the change list is the review).

## R10. Unsaved edits

**Decision**: the builder's Back link and the import's replace ask for confirmation when the tree differs from the
saved one, and `beforeunload` warns on reload or tab close. The app uses `BrowserRouter` (not a data router), so
`useBlocker` is unavailable; other in-app navigation is not intercepted (documented gap, low risk: the nav is outside
the form).

## R11. New apps (contract gap G1)

**Decision**: `/apps/new` shows name, URL and the builder over a starter definition (`{ format, schemaVersion: "1.0.0",
root: { type: "object", fields: [] }, definitions: {} }`) **without** live check or import (both endpoints need an app
id). Create sends `{ name, url, definition }`; its 422 `SCHEMA_DEFINITION_INVALID` details are shown as a check result.
Reported to the orchestrator as gap G1 with two possible contract fixes: app-less `POST /api/schema/check` and
`/api/schema/import`, or creating an app without a version (`needs-import`).

## R12. Versions pages

**Decision**: `/apps/:id/schema/versions` (list) and `/apps/:id/schema/versions/:revision` (view), readable by anyone
signed in. The view shows the definition with the builder's tree in read-only mode (no buttons, rows still selectable to
see settings), the saved warnings and change list, and both compiled schemas with the existing JSON viewer
(generalised to any schema and file name).

## R13. Content flags and re-resolve

**Decision**: the contents table replaces its version-string comparison with the server's `schemaOutdated` and adds
`referencesOutdated`. The content page lists `outdatedReferences` (path, kind, id, reason in words) and offers editors
**Re-resolve** (`POST …/resolve`), which updates the page's content; a 422 lists its issues with the existing problem
list.

## R14. "Used in" and refused deletes

**Decision**: `UsageList` (shared UI) renders `Usage[]`: one entry per content (app — content (language), linked to the
content page) with its references (`path` and whether it names the grapheme, a sound or the word). Grapheme and word
pages load their usages; a refused delete (`REFERENCED`) shows "Used by N contents" with a "Show where" link that moves
focus to the list (graphemes, words) or loads the sound's usages under the sound.

## R15. Seed

**Decision**: grapheme, sound and word seed ids become UUIDs (`seedIds` keeps the readable helpers), and phoneme
labels become IPA-like (`/k/`). Apps:

- **Feed The Monster**: revision 1 = the FTM 2.1.0 import (`legacy`), current; its English starter pinned to it.
- **FTM references preview**: revision 1 = FTM 2.1.0 import, revision 2 = `3.0.0` built in the builder with
  `StoneText` → reference `["grapheme"]`, `PromptText` → `["grapheme","word"]`, `PromptAudio` → `["sound"]` (contract
  §11's suggested shape). Contents: one pinned to revision 1 (schema outdated), one resolving, one whose references are
  outdated (`changed`).
- **Word Garden (legacy)**: a stored legacy schema with a definition cycle → `needs-import` with its problem.

`fixtures/ftm-definition.json` is the mock importer's output for `ftm-content-schema.json`, committed and checked equal
by a test (like the API's fixture).

## R16. No new dependencies

Everything uses React, MUI, rjsf and Ajv already in the project. No library table needed.

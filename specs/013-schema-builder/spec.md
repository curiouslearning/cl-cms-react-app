# Feature Specification: CMS Schema Builder

**Feature Branch**: `013-schema-builder` (stacked on `012-web-image` @ `68d82b3`)

**Created**: 2026-10-22

**Status**: Draft

**Input**: User request (through the orchestrator): the CMS owns each app's content schema. Admins design it in a
**schema builder**; the URL fetch and "Reload schema" are retired; a JSON Schema can still be imported once (upload,
or a one-time fetch from the app URL) into the builder. Content forms render strict grapheme, word and sound
**references**; contents show "schema outdated" and "references outdated" with a per-content **Re-resolve**; phonics
pages show where an item is used and handle deletes refused because of references.

The authoritative cross-project contract is copied verbatim to
[contracts/schema-builder-contract.md](./contracts/schema-builder-contract.md) (source:
`cl-cms-express-api/specs/017-schema-builder/contracts/schema-builder-contract.md`, draft v4 of the app-management
contract, 2026-10-22). This feature implements **§10 "What cl-cms-app does"**, the HTTP client for every endpoint of
§8 the frontend uses, and an in-memory mock API that behaves per §2–§9. Where the contract and v3 differ, v4 wins.

The user's decisions for this feature are binding and numbered **U1–U10** below; they are cited by the requirements.

- **U1** Schema ownership: the CMS owns schemas; admins design them in the builder; URL fetch and reload are retired. A
  JSON Schema can still be imported once (upload, or one-time fetch from the app URL) into the builder. Apps with
  `schemaStatus: needs-import` prompt admins to import.
- **U2** Field types: string, integer, number, boolean, enum, object, map (dynamic keys, optionally with named fields),
  array, primitive union, reusable named definitions, reference (grapheme / word / sound, any combination), and `raw`
  fragments (read-only, from import).
- **U3** Field options: required, default, min/max, lengths, item counts, pattern, title, description; keys with spaces
  and any casing.
- **U4** Depth guardrails: warn at depth ≥ 4; a stronger warning for a list of objects inside a list of objects; refuse
  saving beyond depth 8; the server's errors and warnings are shown inline at their node plus a summary, from the
  debounced check endpoint, so the UI and the server always agree.
- **U5** Reorder: keyboard-accessible move up / move down / indent / outdent buttons. No drag and drop.
- **U6** Live preview of the content form, built with the existing form renderer, from the compiled schema.
- **U7** Versioning: `schemaVersion` pre-filled with the server's suggestion; breaking and additive changes listed;
  `SCHEMA_VERSION_TAKEN`, `SCHEMA_VERSION_NOT_GREATER`, `SCHEMA_REVISION_CONFLICT` and the understated-bump warning
  handled; a version list and a view of each version.
- **U8** Content form: `x-cms-ref` fields are one strict picker for the allowed kinds writing `{type, id}`, no free
  text; sounds labelled like `c — /k/` and playable; `x-cms-source` pickers unchanged; reference issue codes shown on
  their fields.
- **U9** Flags: badges for `schemaOutdated` and `referencesOutdated`, the outdated reference list, and a per-content
  Re-resolve. No bulk action.
- **U10** Phonics pages: "Used in" lists on grapheme, sound and word pages; 409 `REFERENCED` on delete handled. App
  pages: Reload schema and create-by-fetch are dropped; creating an app goes through the builder.

## Clarifications

### Session 2026-10-22 (settled from U1–U10 and the contract; no human questions were needed)

- Q: Does the browser compile or check definitions itself? → A: No. Errors, warnings, the version suggestion and the
  compiled schemas always come from the server's check endpoint (contract §8.1), called after the admin stops editing
  for a moment (debounced). Problems are shown only for the exact definition the server checked; while a newer edit is
  being checked the builder says so instead of showing stale problems (U4).
- Q: Where is a problem shown? → A: At the tree row of the node its `at` names (the closest row that holds it, for
  example a union option's problem on the union), and in a summary list whose entries select that row. Problems
  without a row (`SCHEMA_VERSION_INVALID`, `SCHEMA_VERSION_UNDERSTATES_CHANGE`) appear next to the version field and
  in the summary. `strong-warning` is shown more prominently than `warning`, `error` most (contract §10).
- Q: When can the admin save? → A: When the latest check has no error and is about the current definition. The
  server stays the authority: a save it refuses (422) shows its errors the same way (U4).
- Q: What does indent / outdent do? → A: Indent moves a field into the field list of the field just above it, at the
  end, when that field is an object or a map (or a list whose items are an object or a map); outdent moves a field out
  of its enclosing object or map to just after it. Both keep the field (key, required flag, node) unchanged. Buttons
  that cannot apply are disabled. Focus stays on the button that was used, on the moved row (U5).
- Q: What happens to a field's settings when its type changes? → A: Title and description are kept; settings that
  belong to the old type are dropped. Changing a `raw` field's type replaces the fragment with a modelled node
  (contract §2.11).
- Q: Renaming a named definition? → A: Every `ref` to it is renamed too, so the definition stays valid. Deleting a
  definition that is still used is allowed; the server reports `DEFINITION_UNKNOWN` at the uses.
- Q: How is "reload and merge" done on `SCHEMA_REVISION_CONFLICT`? → A: The builder keeps the admin's edits and offers
  two choices: **Keep my edits** (they are re-based on the new current revision and re-checked, so the version
  suggestion and the change list now compare with what the other admin saved; nothing is saved until the admin saves
  again) or **Load revision N** (the admin's edits are discarded). The tree is not merged node by node; the change
  list shows exactly what saving would change.
- Q: What does the preview use? → A: The authoring schema compiled by the latest successful check, rendered by the
  content form's renderer with the same pickers. Its document starts from the schema's defaults, is never saved, and
  has no content language (pickers say so).
- Q: Which items does a reference picker offer? → A: The content language's items of the field's kinds, grouped:
  graphemes (by text), words (by text) and sounds (one per grapheme sound, labelled `<grapheme> — <phoneme label>`).
  Typing filters by label. Only a listed item can be chosen; clearing the field removes the value. A stored reference
  that the language doesn't have is shown as unknown and flagged, never silently replaced.
- Q: How is the sound or word recording played? → A: With a Play button next to the field when the chosen sound or word
  has audio, from the CMS's own address (as the `x-cms-source` audio picker does).
- Q: Where is "Used in" for a sound shown? → A: Sounds are listed on their grapheme's page; the grapheme's "Used in"
  covers its sounds (each reference says whether it names the grapheme or one of its sounds). When deleting a sound is
  refused, its own usages are loaded and listed under it.
- Q: What does the new-app page do? → A: Name, URL and a builder over a starter definition (an empty root object,
  version `1.0.0`). Creating sends `{ name, url, definition }` (contract §8.2). Because the check and import endpoints
  need an existing app (§8.1), the new-app builder has **no live check and no import**: the server's 422 on create is
  shown inline like a check, and import is offered on the app's own builder once it exists. This is a contract gap
  (see Dependencies, G1).
- Q: What happens to `schemaUrl` / `schemaFetchedAt`? → A: No longer shown (they are deprecated, contract §8.2). The
  version's provenance (builder, upload, app URL, legacy) is shown instead.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An admin designs an app's schema in the builder (Priority: P1)

An admin opens an app's schema builder, edits the field tree (add, change, reorder, nest), named definitions and the
schema version, sees the server's problems at the fields and a live preview of the content form, and saves a new
version.

**Why this priority**: the CMS owns schemas now (U1); without the builder nothing can change an app's schema.

**Independent Test**: with the mock, open the seeded app's builder as an admin, add a field of each type, reorder it
with the buttons, see a depth warning on a deep field, and save a new version.

**Acceptance Scenarios**:

1. **Given** an admin on an app's builder, **When** it opens, **Then** it shows the app's current definition as a tree
   (root fields, then named definitions), the schema version field, the check status and the preview.
2. **Given** the builder, **When** the admin adds a field and chooses its type, **Then** every type of U2 except `raw`
   can be chosen, and the field's settings show exactly that type's options (U3): string (min/max length, pattern,
   default, picker hint), integer and number (minimum, maximum, default), boolean (default), enum (values, default),
   object (fields), map (value type and optional named fields), array (item type, min/max items), union (2–4 primitive
   options with their constraints, default), named definition (which one), reference (any non-empty combination of
   grapheme, word and sound).
3. **Given** a field, **When** the admin edits its key, **Then** any text is kept exactly as typed, including spaces
   and any casing (`Select your player`), and required, title and description are editable for every field.
4. **Given** a field among siblings, **When** the admin uses Move up, Move down, Indent or Outdent (keyboard or
   pointer), **Then** the field moves as described in Clarifications, the buttons that cannot apply are disabled, and
   focus stays on the used button.
5. **Given** named definitions, **When** the admin adds, renames or deletes one, or edits its node, **Then** the tree
   reflects it; renaming updates every reference to it.
6. **Given** a `raw` field (from an import), **Then** its fragment is shown read-only, and it can be deleted or
   replaced by choosing a modelled type.
7. **Given** the admin edits, **When** they stop for a moment, **Then** the definition is checked by the server and its
   errors and warnings appear at their rows and in a summary; a summary entry selects its row; `strong-warning` is more
   prominent than `warning`; while a newer edit is waiting for its check, the status says "Checking…" and no stale
   problem is shown.
8. **Given** a definition with a container at depth 4 or more, **Then** each such row shows the server's
   `NESTING_DEEP` warning; a list of objects inside a list of objects shows `NESTED_OBJECT_LISTS` more prominently; at
   depth 9 or more the row shows `DEPTH_EXCEEDED` and Save is disabled (U4).
9. **Given** a successful check, **Then** the preview renders the content form from the compiled authoring schema with
   the content form's own renderer, and changes as the definition changes (U6).
10. **Given** a check that fails (network or server), **Then** the status says so with Retry, and Save stays disabled
    until a check succeeds.
11. **Given** a contributor or editor, **Then** the builder is not offered (admin only); the version list and views are
    readable by anyone signed in.
12. **Given** the admin has unsaved edits, **When** they leave the builder through the page's own links, **Then** they
    are asked to confirm discarding them.

---

### User Story 2 - Versions are suggested, saved safely and browsable (Priority: P1)

**Why this priority**: every save is an immutable version that games and contents depend on (U7).

**Independent Test**: change a field from optional to required, see the suggested major version and the breaking
change listed, save, then open the version list and the new version's page.

**Acceptance Scenarios**:

1. **Given** a check result, **Then** the version field is pre-filled with `versionSuggestion.suggested` until the admin
   types their own, the bump (`initial`, `none`, `patch`, `minor`, `major`) is shown, and the breaking and additive
   changes are listed with their paths; a change with `at` selects its row.
2. **Given** the admin typed a version, **When** a newer suggestion arrives, **Then** their version is kept and a "Use
   suggested X" action is offered.
3. **Given** the admin saves, **Then** the definition is sent with the revision it was based on (`baseRevision`, `null`
   for an app without a version) and, after an import, `importedFrom`; on success the builder says which revision was
   saved and starts from it.
4. **Given** the server answers with the current version unchanged (identical definition and version), **Then** the
   builder says nothing changed.
5. **Given** a save refused with `SCHEMA_VERSION_TAKEN`, **Then** the version field says the version is used by
   revision N; with `SCHEMA_VERSION_NOT_GREATER`, **Then** it says the version must be greater than the current one and
   offers the suggested version in one action.
6. **Given** a save refused with `SCHEMA_REVISION_CONFLICT`, **Then** the builder says another admin saved revision N
   and offers "Keep my edits" or "Load revision N" (Clarifications); the edits are not lost unless the admin chooses
   to.
7. **Given** a save refused with 422 `SCHEMA_DEFINITION_INVALID`, **Then** its errors and warnings are shown like a
   check's, and its version suggestion is used.
8. **Given** a version greater than the current one but a smaller bump than suggested, **Then** the
   `SCHEMA_VERSION_UNDERSTATES_CHANGE` warning is shown next to the version before saving (from the check) and the save
   is allowed.
9. **Given** an app, **When** anyone signed in opens its version list, **Then** every version is listed newest first
   with revision, schema version, provenance, who saved it and when, how many contents are pinned to it and which is
   current; each opens its version page.
10. **Given** a version page, **Then** it shows the version's facts, its saved warnings and change list, its definition
    as a read-only tree, and its compiled authoring and public schemas (readable and downloadable).

---

### User Story 3 - An existing JSON Schema is imported into the builder (Priority: P1)

**Why this priority**: existing apps (FTM 2.1.0) bring their schema once (U1).

**Independent Test**: on an app's builder, import the FTM 2.1.0 schema file; the tree shows its fields with the
server's warnings; save it.

**Acceptance Scenarios**:

1. **Given** an admin on an app's builder, **When** they choose Import and upload a JSON file, **Then** it is sent to
   the import endpoint and the result opens in the builder with its errors and warnings (including `IMPORTED_AS_RAW` and
   `IMPORT_DROPPED_ANNOTATION`); nothing is saved until they save.
2. **Given** Import, **When** the admin chooses "Fetch once from the app URL", **Then** the server fetches it once and
   the result opens the same way; the address that will be fetched is shown first.
3. **Given** unsaved edits, **When** an import would replace them, **Then** the admin confirms first.
4. **Given** a file that isn't JSON or isn't a JSON object, **Then** it is refused in the browser with the reason;
   **given** the server refuses the import (`IMPORT_FAILED`, `SCHEMA_FETCH_FAILED`), **Then** its message is shown and
   the builder keeps its definition.
5. **Given** an imported definition is saved, **Then** the save carries `importedFrom` (`import-upload` or
   `import-app-url`, with the source URL for the latter).
6. **Given** an app whose `schemaStatus` is `needs-import`, **Then** its page and its builder say so with the server's
   reasons (`schemaProblems`) and offer Import.

---

### User Story 4 - App pages use versions instead of fetched schemas (Priority: P1)

**Why this priority**: the old fetch/reload flows are retired (U1, U10).

**Independent Test**: create an app with the builder; open an app's page and see its schema revision and links to the
builder and versions, and no Reload schema.

**Acceptance Scenarios**:

1. **Given** an admin on New app, **Then** they enter name and URL and design the schema in the builder (starting from
   an empty root object, version `1.0.0`); Create sends name, URL and the definition; a 422 shows the server's problems
   in the builder; success opens the new app.
2. **Given** an app page, **Then** it shows the schema version and revision (or "Needs import"), links to the version
   list and (admins) to the builder; Reload schema, the schema address and "loaded from the app" are gone.
3. **Given** an admin editing an app's name or URL, **Then** only those are sent; the schema is not part of that form.
4. **Given** the app list, **Then** an app that needs an import is marked.

---

### User Story 5 - Editors pick strict references in the content form (Priority: P1)

**Why this priority**: references are what the new schemas are for (U8).

**Independent Test**: open the seeded content of the app with references, pick a sound for a prompt recording, play
it, save; then save a reference to a grapheme of another language through the mock and see the issue on its field.

**Acceptance Scenarios**:

1. **Given** a field whose schema has `x-cms-ref`, **Then** it is one picker (not a group of `type`/`id` fields)
   offering only the content language's items of its kinds, and choosing one writes `{ "type", "id" }`.
2. **Given** the picker, **Then** typing filters the list but free text is never kept: leaving the field with text that
   matches no item keeps the previous value.
3. **Given** a sound option, **Then** it is labelled `<grapheme> — <phoneme>` (`c — /k/`); a chosen sound or word with a
   recording can be played next to the field.
4. **Given** a saved reference, **Then** the field shows the chosen item's label; a reference the language doesn't have
   shows as unknown and is flagged.
5. **Given** no content language is chosen, **Then** reference pickers are disabled with the existing "choose the
   content language" note; contributors see the chosen item's label read-only.
6. **Given** a save refused with 422 `CONTENT_INVALID` whose issues carry `REFERENCE_NOT_FOUND` or
   `REFERENCE_WRONG_LANGUAGE`, **Then** each issue is shown on its field with a plain explanation of the code, and in
   the problem list.
7. **Given** fields with `x-cms-source`, **Then** they keep today's free-text pickers unchanged.
8. **Given** the app's authoring schema, **Then** the browser check accepts the `x-cms-ref` keyword (registered next to
   `x-schema-version` and `x-cms-source`).

---

### User Story 6 - Outdated contents are flagged and can be re-resolved (Priority: P2)

**Why this priority**: published content never changes on its own; editors need to see and fix staleness (U9).

**Independent Test**: open the seeded app with references: one content shows "Schema outdated", another "References
outdated"; on the latter, the outdated references are listed and Re-resolve clears the flag.

**Acceptance Scenarios**:

1. **Given** the contents list, **Then** a content with `schemaOutdated` shows a "Schema outdated" badge and one with
   `referencesOutdated` a "References outdated" badge.
2. **Given** a content page with `schemaOutdated`, **Then** it says the content was validated against an older version
   and that saving validates it against the current one.
3. **Given** a content page with `outdatedReferences`, **Then** each is listed with its path, kind and reason
   (`changed`, `missing`, `wrong-language`, `snapshot-stale`) in plain words.
4. **Given** an editor on such a content, **When** they choose Re-resolve, **Then** that one content is re-resolved,
   the page shows the result (flags and list refreshed) and a 422 shows its reference issues; contributors don't see
   the action. There is no bulk action.

---

### User Story 7 - Phonics pages show usage and explain refused deletes (Priority: P2)

**Why this priority**: referenced graphemes, sounds and words cannot be deleted (U10).

**Independent Test**: open a grapheme used by the seeded contents: "Used in" lists the contents; deleting it is refused
with the count and a link to the list.

**Acceptance Scenarios**:

1. **Given** a grapheme page, **Then** "Used in" lists each content (app, content, language, linked to the content
   page) with the paths of its references and whether each names the grapheme or one of its sounds; "Not used" when
   empty.
2. **Given** a word page, **Then** it shows "Used in" the same way.
3. **Given** a delete of a grapheme, sound or word refused with 409 `REFERENCED`, **Then** the message says how many
   contents use it and offers to show where; for a sound, its usages are loaded and listed.
4. **Given** deleting a referenced item's audio or image, **Then** it stays allowed (no new prompt).

### Edge Cases

- A check answers after a newer edit: it is ignored (only the latest request's answer is shown).
- The check endpoint answers 400 (a definition the server considers malformed): the message and path are shown in the
  status; Save stays disabled.
- An app without a version (`needs-import`): the builder starts from an empty root object with `baseRevision: null`;
  its suggestion is `initial`.
- A problem whose `at` names no row (a stale pointer): it is listed in the summary only.
- A key with `/` or `~` (JSON Pointer escaping) and keys with spaces map to the right rows.
- An enum with number or boolean values round-trips without turning them into strings.
- A definition used in several places: a problem listed at each use path selects the definition's row.
- Deleting the field or definition that is selected: the selection moves to its parent.
- Re-resolve of a content whose referenced item is now gone: the 422's issues are listed; the flag stays.
- A content of an app that needs an import: no references, flags as the server reports them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (U1, U2, U3): Admins MUST be able to edit an app's definition (contract §2) as a tree: every node type of
  U2 except creating `raw`; every option of U3; keys of any text; named definitions; the schema version.
- **FR-002** (U5): Fields MUST be reorderable with keyboard-accessible Move up, Move down, Indent and Outdent buttons,
  each with an accessible name naming the field. No drag and drop.
- **FR-003** (U4): The builder MUST call the check endpoint, debounced, for the current definition and show its errors
  and warnings at their rows (from `at`) and in a summary; problems MUST only be shown for the definition they were
  computed for. Save MUST be disabled while the latest check has errors or is not about the current definition.
- **FR-004** (U6): The builder MUST show a live preview of the content form from the latest compiled authoring schema,
  using the content form's renderer and pickers.
- **FR-005** (U7): The version field MUST be pre-filled with the server's suggestion and show the bump and the breaking
  and additive changes; saves MUST send `baseRevision` (and `importedFrom` after an import) and handle 201, the 200
  no-op, 409 `SCHEMA_REVISION_CONFLICT`, `SCHEMA_VERSION_TAKEN`, `SCHEMA_VERSION_NOT_GREATER`, 422
  `SCHEMA_DEFINITION_INVALID` and the `SCHEMA_VERSION_UNDERSTATES_CHANGE` warning as US2 describes.
- **FR-006** (U7): Anyone signed in MUST be able to list an app's versions and view one (definition, compiled schemas,
  warnings, change list, pinned content count, provenance).
- **FR-007** (U1): Admins MUST be able to import a JSON Schema by upload or one-time fetch from the app URL into the
  builder; import never saves.
- **FR-008** (U1, U10): App pages MUST drop Reload schema and create-by-fetch; New app MUST create with
  `{ name, url, definition }`; app pages and the list MUST show `schemaRevision` and `schemaStatus` and prompt an
  import for `needs-import` with `schemaProblems`.
- **FR-009** (U8): The content form MUST render each `x-cms-ref` node as one strict picker writing `{ type, id }` from
  the content language's items of its kinds; sounds labelled `<grapheme> — <phoneme>` and playable; no free text;
  `x-cms-ref` registered in the browser validator; `x-cms-source` pickers unchanged.
- **FR-010** (U8): `CONTENT_INVALID` issues with `REFERENCE_NOT_FOUND` / `REFERENCE_WRONG_LANGUAGE` MUST be shown on
  their fields with the code explained.
- **FR-011** (U9): The contents list and content page MUST show badges for `schemaOutdated` and `referencesOutdated`;
  the content page MUST list `outdatedReferences` and offer editors a per-content Re-resolve.
- **FR-012** (U10): Grapheme and word pages MUST show "Used in" from the usages endpoints (a grapheme's includes its
  sounds); a refused delete (409 `REFERENCED`) of a grapheme, sound or word MUST show the content count and where it is
  used.
- **FR-013**: The HTTP client MUST implement every endpoint the frontend uses from contract §8 with its request and
  response shapes, and expose the error `code` and `details` of the envelope so pages can tell the 409/422 cases apart.
- **FR-014**: The in-memory mock API MUST behave per the contract for those endpoints: definition shape (400), checks
  and guardrails (§3, §7: depth, nested lists, cycles, keys, ranges, defaults, enums, unions, references, picker hints,
  patterns and ReDoS, raw fragments, schema version, size), compilation (§5), version suggestion and save rules (§3.4),
  import (§4), reference validation, resolution and outdated detection (§6, §9), re-resolve, usages and the
  `REFERENCED` delete guard (§8.5).
- **FR-015**: The mock seed MUST let a person try every feature: an app with a built schema using grapheme, word and
  sound references, a content that resolves, one with outdated references, one with an outdated schema, and an app
  that needs an import. The FTM 2.1.0 import MUST be available as a fixture (the definition the mock's import produces).
- **FR-016**: Every new page and dialog MUST pass an automated accessibility check with zero violations; every new route
  loads with the Apps section (no start-up bundle growth beyond the budget).

### Key Entities

- **Definition** (contract §2): format, schema version, root node, named definitions; nodes of the U2 types; fields
  `{ key, required, node }`.
- **Problem** (§7.1): code, severity, message, instance path, definition pointer, depth.
- **Version suggestion** (§3.4): current, bump, suggested, breaking and additive changes.
- **Schema version** (§8.1): revision, schema version, provenance, who and when, pinned content count, current flag,
  definition, compiled schemas, warnings, suggestion.
- **Check result / import result** (§8.1).
- **Content flags** (§8.3, §9): `schemaRevision`, `schemaOutdated`, `referencesOutdated`, `resolvedAt`,
  `outdatedReferences`.
- **Usage** (§8.5): app, content, language and the references in it.

## Success Criteria *(mandatory)*

- **SC-001**: An admin can build a definition with every U2 type (except raw) and every U3 option and save it as a
  version in the mock, with keyboard only.
- **SC-002**: For the FTM 2.1.0 import, the builder shows exactly the server's 8 `NESTING_DEEP` and 3
  `NESTED_OBJECT_LISTS` warnings at their rows (contract §3.2) and no error.
- **SC-003**: A definition with a container at depth 9 cannot be saved from the builder.
- **SC-004**: Every 409/422 case of the save endpoint has a visible, specific message and a next step.
- **SC-005**: A reference field never stores free text: every value it writes is `{ type, id }` of an offered item.
- **SC-006**: Every acceptance scenario has an automated test; every new page and dialog passes `jest-axe`; the five
  gates stay green at every commit; initial JS stays within 150 kB gzip.

## Assumptions

- **A1**: `GET /api/apps/:id` carries `schemaRevision` and `schemaStatus` like the list's `AppSummary` (the contract
  lists them on `AppSummary` and the row covers both endpoints).
- **A2**: A save's 200 no-op is recognised by the returned revision being the `baseRevision` (the client does not read
  status codes).
- **A3**: Problems may carry a `path` with no matching row; they are listed only. `at` values follow §3.2's pointer
  form (`/root/...`, `/definitions/<name>/...`).
- **A4**: Contents of an app whose current version is newer show "Schema outdated" from the server's flag; the
  frontend no longer compares version strings.
- **A5**: The mock's seed grapheme, sound and word ids become UUIDs (the compiled reference `id` pattern requires them);
  the seed's phonemes get IPA-style labels (`/k/`) so sound labels read like the contract's example.

## Dependencies

- Contract v4 (`contracts/schema-builder-contract.md`); cl-cms-express-api 017 implements it (not yet available: this
  feature builds against the mock and the HTTP client).
- **G1 (contract gap, reported)**: the check (`POST /api/apps/:id/schema/check`) and import
  (`POST /api/apps/:id/schema/import`) endpoints need an existing app, and `POST /api/apps` requires a definition, so a
  new app cannot be live-checked or created from an import. This feature builds the new-app builder without live check
  and without import (server problems shown from the create 422), and offers import once the app exists.

## Out of Scope

- Drag-and-drop reordering (U5), a bulk re-resolve (U9), editing a `raw` fragment's JSON, viewing a content's resolved
  public document, the public content endpoint and the public image route (served to games, not the CMS).

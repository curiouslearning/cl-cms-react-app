# Feature Specification: Create a language version from the library (web)

**Feature Branch**: `055-language-version-from-library-web` (from `origin/develop`)

**Created**: 2026-12-22

**Status**: Ready (clarified and analyzed by the agent; answers recorded below)

**Input**: GitHub issue #55 in curiouslearning/cl-cms-express-api ("F7 · Create a language version from the
library", roadmap Stage 2), the owner's decisions recorded on it (schema-driven content stays; ZIP upload stays; the
generated version is a draft only; only a build makes a pack version), and its API part (branch
`055-language-version-from-library`, not merged yet: its `docs/openapi.yaml`, PRD R-57 and
`specs/055-language-version-from-library/spec.md`). This folder is the web part: an editor starts another language's
version of a gameplay document from the content page, sees what the target library still lacks, and, when nothing
is missing, creates the draft and opens it.

**Issue**: #55 in curiouslearning/cl-cms-express-api; the folder number matches it (`specs/055-…` is free here).
Roadmap: CMS Product Features, Stage 2, **F7**.

**Release**: the API part releases first (it adds the route); this part needs it. The API part is safe alone: the
route is new, and its drafts show with the screens of Git Issue 120, which are on `develop`.

**Requirements touched**: **R-57** (this change gives it its web screen), **R-24** (the content page), **R-56** (a
generated draft is a draft: the words that called every draft an AI client's), **R-46** (the new controls'
accessibility).

## How it works, from the API (read only here)

- `POST /api/apps/:id/contents/:contentId/language-version` `{ langCode, name?, schemaRevision?, dryRun?, choices? }`,
  editors (session or bearer token). The source's live version for the revision (default active) is copied; each
  library reference is filled with the target language's item of the same type whose library key has the same slug
  (a sound: the target sound of the same-key letter and phoneme), or with a caller's choice for that source item.
- The answer `LanguageVersionResult`: `sourceContentId`, `sourceVersionId`, `langCode`, `name`, `schemaRevision`,
  `schemaVersion`, `references`, `filled`, `missing` (`path`, `type`, `sourceId`, `label`), `missingByType` (every
  kind), `ready`, `dryRun`, `content` (`AppContent` or null).
- With anything missing nothing is stored (200, `content` null). A dry run that is ready stores nothing either
  (200). Otherwise the filled document is checked like any save (422 `CONTENT_INVALID`) and stored as a pending draft
  with `source: "generated"`, whoever asks, on the target language's document with that name (or a proposed one):
  201 with `Location`, `content` showing the draft. 400 for the same or an unknown language, 404 for an unknown app or
  document (a proposed document too), 409 `CONTENT_VERSION_MISSING` when the source has no live version for the
  revision.

## User Scenarios & Testing

### User Story 1 - See what another language's library lacks (Priority: P1)

An editor on a content's page opens "Another language's version", picks a target language (and may change the name),
and checks it. The page says how many of the document's references the target library fills and lists, grouped by
asset type with a count each, every item it lacks (its text in the source language, and where it is used). Nothing is
stored.

**Independent Test**: in the mock, "FTM references preview" → "English – ready for 3.0.0" at revision 2, check
Haitian Creole: one letter and one sound are missing.

**Acceptance Scenarios**:

1. **Given** a content shown at a live version, **When** an editor checks a target language, **Then** the page
   shows "<filled> of <references> references found in <language>" and, when something is missing, "Missing in
   <language>: …" grouped by type ("Letters (1)", "Sounds (1)" …), each item with its source text and path.
2. **Given** the result, **When** the editor changes the language or the name, **Then** the result is cleared and
   "Create draft" is not offered until the next check.
3. **Given** a document with no references, **When** checked, **Then** the page says it has no library references
   and offers "Create draft".
4. A refusal (400, 404, 409 `CONTENT_VERSION_MISSING`, 422 with problems) is shown in words, with the problems listed.

### User Story 2 - Create the draft and open it (Priority: P1)

When nothing is missing, "Create draft" stores the draft and opens it (`?draft=true` on the target content), where
the draft screens of Git Issue 120 let an editor accept or discard it.

**Acceptance Scenarios**:

1. **Given** a ready check, **When** the editor presses "Create draft", **Then** the API is called without
   `dryRun`, a toast says the draft was created, and the page opens the target document's draft for the revision.
2. **Given** a draft opened this way, **Then** its history entry says "generated from the library" and the draft
   notes do not call it an AI client's.

### User Story 3 - Only where it applies (Priority: P2)

The section shows only to editors, on a content (not a new one, not a proposed document, not a draft, not a copy
being prepared) shown at a live version of a versioned app. Contributors do not see it.

### Edge Cases

- A target language list without the source's language and without retired languages (the pickable languages).
- A second press while a request runs does nothing.
- A missing item whose source no longer exists (`label` null) shows "an item no longer in the library".
- More than 50 missing items: the counts stay complete and the list shows the first 50 with "and <n> more".

## Requirements

- **FR-001** The client offers `appContents.createLanguageVersion(appId, contentId, input)` returning
  `LanguageVersionResult`, decoded field by field; `ContentVersionSource` gains `generated`.
- **FR-002** The contract snapshot (`src/test/contract/openapi-schemas.json`) is refreshed from the API branch, and
  fixtures `languageVersionResultJson` (missing) and `languageVersionCreatedJson` (stored) match it.
- **FR-003** The mock implements the call as the API does (match by library key, a sound by its letter and phoneme,
  nothing stored when missing (the client sends no choices, so the mock takes none), a dry run, a pending draft with source `generated` on the target
  document of that name or a proposed one), and the seed lets a person see both a missing and a ready check.
- **FR-004** The content page offers the "Another language's version" section (US1 to US3).
- **FR-005** Drafts are named without assuming who wrote them where the client cannot tell (the draft note, the
  contents table's proposed mark); the history names a `generated` version "generated from the library".
- **FR-006** Accessible: labelled controls, the result announced in a polite live region, focus moves to the result
  heading after a check, no sideways scroll at 360 px and 1024 px; axe clean.
- **FR-007** (review): The section lists every filled reference with its source and target text ("Pairings to
  check") before "Create draft", and the draft page opened after a create lists them again; the references that need a
  choice are listed with their candidates and block "Create draft" (the page has no picker).
- **FR-008** (review): When the target document has a draft waiting for review, the section says so before "Create
  draft": "This replaces the draft waiting for review, <who wrote it>."
- **FR-009** (review): The mock follows the API: a sound's text has one pair of slashes, its phoneme is taken from the
  source language, deleted items never match, `needsChoice`, `matched`, `pendingDraft` and `supersededDraftId`.
- **FR-010** (review): Drafts are named truthfully from their `source`: "written by an AI client with <email>’s token",
  "generated from another language’s version by <email>", or "written by <email>" when an older API sends no source;
  the history and the proposed mark follow the same rule.
- **FR-011** (browser check): The missing items, the pairings (in the section and on the created draft) and the
  references that need a choice list one row per distinct item ("c, in 18 places"; "c → c, in 20 places"), by type
  with the counts of distinct items and of places, each row's places (paths) folded behind it; the cap of 50 counts
  distinct rows ("and <n> more"). "<filled> of <n> references found" stays.
- **FR-012** (browser check): When the created draft opens, the focus moves to the content's title, as after an
  accept or a discard.
- **FR-013** (browser check): The name defaults to the source's name with the source language's name replaced by the
  target language's ("English – ready for 3.0.0" → "Hindi – ready for 3.0.0") when it contains it, else the source's
  name; it stays editable, and once edited a change of language keeps it.

## Success Criteria

- **SC-001** An editor can go from a content to its other-language draft in two presses after picking a language.
- **SC-002** Every missing item is listed or counted; nothing is stored while anything is missing.

## Clarifications

### Session 2026-12-22 (answered by the agent)

- Q: Which version is copied? → A: the shown version's revision (`content.version.schemaRevision`), sent as
  `schemaRevision`; what you see is what is translated.
- Q: Choices (a different target item for a source item)? → A: not in this screen. The API takes them (MCP and REST
  callers); the screen lists what is missing so the editor adds it to the library and checks again. A picker per
  missing item would be a design decision (see "Open").
- Q: Name? → A: defaults to the source's name; the API uses the target document of that name in that language if
  there is one (the draft goes on it), else a proposed document. Changed by the browser check (FR-013): the source
  language's name in it becomes the target language's. No conflict with the target rule: the name still finds the
  target document, and an editor who wants the source's name types it.
- Q: A "generated" draft in the draft screens of Git Issue 120? → A: the summaries of drafts carry no source, so the
  note and the proposed mark stop saying "AI client" and say who wrote the draft; the history, which has the source,
  says "generated from the library".
- Q: A worklist for missing items (#41), closest-sound matching, an empty journey? → A: out of scope (open on the
  issue), as on the API.

### Analyze (answered by the agent)

- Coverage: FR-001/002 → T001; FR-003 → T002; FR-005 → T003, T004; FR-004/006 → T005, T006. Documents → T007–T010.
- No new library; no new route; the section is part of the content page's chunk.

### Review (APPROVE WITH NITS, 2026-12-22)

Two medium and six low findings; the web's share is T012 to T016, then the living documents (T017 to T020). The
pairings shown on the draft page come from the create's answer (the page's navigation state): a draft opened later
does not show them, as the API stores no pairing (that would need a migration).

### Browser check (2026-12-23)

The coordinator's check on the mock found three things, T021 to T023, then the living documents (T024 to T026): the
lists repeated an item once per place, the focus stayed on `<body>` when the created draft opened, and a Hindi
version was proposed under the English name.

## Open for the product owner and design

- The design canvas needs an organisation sign-in that this session does not have: the section's placement, its
  title and words, a picker for choices per missing item, and a "create anyway" for a partial version are design
  decisions that can change this screen.
- The mapping rule (same library key slug) is the API's decision, open on the issue.
- Matching by key slug can pair look-alike words: the page now shows every pairing, and a key with a collision suffix
  needs a choice, which the page cannot make yet (no picker).
- The default name replaces the source language's name with the target's (FR-013); a team that keeps one name across
  languages would type it.

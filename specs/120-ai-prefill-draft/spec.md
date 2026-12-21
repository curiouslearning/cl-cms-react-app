# Feature Specification: AI pre-fill lands as a draft (web)

**Feature Branch**: `120-ai-prefill-draft-web` (from `origin/develop`)

**Created**: 2026-12-21

**Status**: Ready (clarified and analyzed by the agent; answers recorded below)

**Input**: GitHub issue #120 in curiouslearning/cl-cms-express-api ("AI pre-fill lands as a draft", roadmap F9
Stage 2), its decision of 19 Dec 2026 (a draft is a content version that is not live; editors accept; an MCP token
cannot), and its API part (branch `120-ai-prefill-draft`, not merged yet: its `docs/openapi.yaml`, its PRD R-56 and
its `specs/120-ai-prefill-draft/spec.md`). This folder is the web part: a document's drafts shown plainly as drafts,
which a signed-in editor accepts or discards.

**Issue**: #120 in curiouslearning/cl-cms-express-api; the folder number matches it (`specs/120-…` is free here).
Roadmap: CMS Product Features, Stage 2, **F9** (AI pre-fill).

**Release**: the API part releases first (it makes an AI client's writes drafts and adds the accept and discard
routes); this part needs it. The API part is safe alone: drafts wait, unseen, until this screen ships.

**Requirements touched**: **R-56** (this change gives it its web screen), **R-24** (the content form and its version
history), **R-46** (the new controls' accessibility).

## How it works, from the API (read only here)

- A version an AI client writes (an MCP tool, or REST with a bearer token) is a **pending draft**: never live, never
  served. One pending draft per document and schema revision; a newer one marks the earlier `superseded`.
- `AppContentSummary.drafts`: the pending drafts, by revision (`id`, `schemaRevision`, `schemaVersion`, `createdAt`,
  `createdBy`). `ContentVersionSummary` gains `draftStatus` (`pending`, `accepted`, `discarded`, `superseded` or null),
  `reviewedBy`, `reviewedAt`, and the source `accepted`.
- `GET …/contents/:contentId?draft=true[&schemaRevision=n]` reads the pending draft (404 when none). A document an AI
  client creates is a **proposed document** (`proposed: true`): only a draft, no content row; it is listed only with
  `GET …/contents?proposed=true`, read only with `?draft=true` (the plain read is 404), counted nowhere, and its public
  URL answers 409. Accepting its draft makes it a content with the same id; discarding it (or deleting it) leaves
  nothing. Drafts live in their own table on the API, so an API rolled back to the previous release cannot see one.
- `POST …/versions/:versionId/accept` (session only, editors): checks and resolves the draft again (422
  `CONTENT_INVALID` with issues when it no longer fits), stores it as the live version (`source: accepted`) and answers
  the content. `POST …/versions/:versionId/discard`: answers the discarded version. Both 409 `CONFLICT` when the version
  is not a pending draft, 404 when unknown.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a document's draft and accept or discard it (Priority: P1)

An editor opens a document an AI client changed. A note says, in words, that a draft is waiting for review, that the
app is not served it, who wrote it (the token's owner) and when. They open the draft (read only, the same banner),
then accept it, which makes it the live version, or discard it after a confirmation.

**Independent Test**: on the mock with a seeded draft, open the document, open the draft, accept it; the document then
shows the accepted version as served and lists no draft.

**Acceptance Scenarios**:

1. **Given** a document with a pending draft, **When** anyone opens it, **Then** a "Draft waiting for review" note names
   the revision, who wrote it and when, and says the app is not served it.
2. **Given** that note, **When** "View draft" is pressed, **Then** the draft's document shows read only, under a banner
   "Draft, not live", with "Accept draft" and "Discard draft" for editors and "Back to the live version".
3. **Given** an editor, **When** they press "Accept draft", **Then** the draft is accepted, a toast says it is live and
   the page shows the live version.
4. **Given** an editor, **When** they press "Discard draft" and confirm, **Then** the draft is discarded and the page
   shows the live version; Cancel changes nothing.
5. **Given** the server refuses the accept with 422, **Then** its problems are listed; with 409, the page says the draft
   is no longer waiting and offers to reload.
6. **Given** a contributor, **Then** the note and the draft show, with no Accept or Discard.
7. **Given** a document an AI client created (only a draft), **When** it opens, **Then** the draft banner shows and the
   form is read only.

### User Story 2 - Find documents with drafts (Priority: P2)

On the app's page, the contents table marks each document with a pending draft ("Draft waiting for review").

**Acceptance Scenarios**:

1. **Given** a document with a pending draft, **When** the app page opens, **Then** its row carries the draft badge.

### User Story 3 - A draft's history (Priority: P3)

The version history names drafts: "draft, waiting for review", "draft, accepted by <email>", "draft, discarded by
<email>", "draft, replaced by a newer draft"; an accepted version reads "accepted from a draft by <email>".

### User Story 4 - The mock answers as the API (Priority: P2)

The mock API keeps the API's rules: a draft is never live or served, `drafts` lists the pending ones, `?draft=true`
reads one, accept re-checks and stores a live version, discard marks it, 409 for a version that is not a pending draft.
The seed holds one pending draft so the screen can be seen on the mock.

### Edge Cases

- A document with drafts for two revisions: the note lists each, each with its own View.
- A draft the server no longer has as pending (someone else reviewed it): 409, "This draft is no longer waiting for
  review", with "Reload".
- Opening `?draft=true` for a revision without a pending draft: "Content not found" names the draft.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client decodes `drafts`, `draftStatus`, `reviewedBy`, `reviewedAt` and the `accepted` source, with
  defaults (`[]`, `null`) when an older API leaves them out.
- **FR-002**: `api.appContents.get` takes `draft`; `acceptDraft` and `discardDraft` call the two routes.
- **FR-003**: The content page shows a draft note whenever the document has pending drafts, and a "Draft, not live"
  banner whenever the shown version is a draft; the form is read only on a draft.
- **FR-004**: Editors get "Accept draft" and "Discard draft" (discard asks first); contributors do not.
- **FR-005**: Accept refusals: 422 issues listed; 409 says the draft is no longer waiting, with "Reload"; others show
  the server's message.
- **FR-006**: The contents table marks documents with pending drafts.
- **FR-007**: The version history names a version's draft status and the `accepted` source.
- **FR-008**: The mock follows the API's draft rules and seeds one pending draft and one proposed document; its drafts
  are kept apart from its versions, as the API's are.
- **FR-009**: The contents table lists proposed documents (it asks with `proposed=true`), marked as waiting for review
  and linked to their draft; a proposed document's page offers Accept and Discard (and Delete), and after a discard
  goes back to the app.
- **FR-010**: A draft's history entry (pending or reviewed) offers no "Create version from this": accepting is the only
  way the web app makes a draft's document live.

### Key Entities

- **Draft**: a version with a `draftStatus`, kept apart from the versions; pending until accepted, discarded or
  superseded.
- **Proposed document**: a document an AI client created, with drafts only, until an editor accepts one.

## Success Criteria *(mandatory)*

- **SC-001**: An editor can tell, on a document's page, without reading JSON, whether an AI client's draft is waiting,
  and accept or discard it in at most two presses (three with the discard confirmation).
- **SC-002**: No path in the web app makes a draft live without an explicit "Accept draft".
- **SC-003**: Zero axe violations on the content page with a draft and on the discard confirmation.

## Assumptions

- The web app only ever writes with a session, so it never makes drafts itself; drafts come from AI clients.
- Editing a draft is done by accepting it and then editing the live version (no "edit the draft" flow).

## Clarifications

### Session 2026-12-21 (answered by the agent, with reasons)

- Q: May an editor edit a draft before accepting it? → A: No: the draft view is read only. Saving from it would write a
  live version while the draft stays pending, which confuses review; accept then edit gives the same result.
- Q: Where does the review happen? → A: On the document's own page (the note and the draft view), not a separate
  queue: the issue asks for the draft to be plainly a draft where it is shown; a queue is a later feature.
- Q: What does a 409 on accept mean to the person? → A: Someone else reviewed it, or a newer draft replaced it:
  "This draft is no longer waiting for review." with "Reload".

### Decision of 21 Dec 2026 (George) and the rework after review

- Drafts are stored in their own table on the API, not with the content versions, so an API image rolled back to the
  previous release cannot see or serve a draft. What editors and tokens see does not change. The web app follows the
  API: `proposed` on a summary and `proposed=true` on the list (FR-009); the mock keeps drafts apart (FR-008).
- The review asked for (and this rework adds) a focus rule after Cancel, Accept and Discard (focus goes to an element
  that exists afterwards), axe on the whole page with the Discard confirmation open, and wrapping of the banner and the
  "Draft waiting for review" mark at narrow widths.
- Released together, API first. The API alone is safe for drafts' serving (no token write becomes live or served, and
  the released web app cannot list or open a proposed document), but the released web app shows a pending draft in a
  document's history as "Superseded by a newer version", from which an editor can "Create version from this" and save
  it by hand; this web half labels drafts and removes that button on a draft (FR-010).

### Analyze (2026-12-21)

- Every FR maps to a task; R-56's web half is covered; no UISPEC screen is renamed; no new route (the draft view is a
  query on the existing content route).

## Out of scope

- A list of every draft across apps; notifications; editing a draft in place; the audit log of reviews (Git Issue
  #118).

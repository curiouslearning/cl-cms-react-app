# Feature Specification: Basic Publish page (live revision and Publish button)

**Feature Branch**: `claude/clt-211-publish-page-51d76f` (from `main`, `8394c9e`)

**Created**: 2026-11-25

**Status**: Draft

**Jira**: [CLT-211](https://curiouslearning.atlassian.net/browse/CLT-211) ("[CMS] Manifest v2 · CMS app · Basic
Publish page: live revision and Publish button", epic CLT-198, draft id T8). Blocked by CLT-209 (the Publish API),
merged on the API's `main` (cl-cms-express-api PR #22).

**Roadmap**: Manifest v2 cut-over (epic CLT-198), first page in gate 1 of the CMS Cutover Plan ("one language with Feed
The Monster plays offline end to end on a test-track build").

**Input**: CLT-211's acceptance criteria (AC1 to AC10), amended by Miguel's hand-off comment of 2026-11-20 (AC3
exception for a publish that stopped part-way), and the API contract of the API's spec 032
([contracts/revisions-api.md](contracts/revisions-api.md), copied from `cl-cms-express-api/specs/032-revisions/contracts/`
on its `main`, `74fa79b`).

## Scope

In this repository, front end only:

- The **Publish page** (`/publish`) stops showing the CMS reconciliation, the PUBLIC bucket delivery states and the
  delivery banner, and shows instead the **live revision** (its number, when and by whom it was published, its
  warnings) or "Nothing published yet", any **publish that is running**, and, for editors, a **Publish** button.
- Publish asks for confirmation, publishes, and reports the outcome in plain words: success with the counts, or why it
  failed and whether the live content changed.
- A client for the two revisions endpoints in `CmsApi`, `types.ts`, the HTTP client (`src/shared/api/http/`) and the
  in-app mock (`src/shared/api/mock/`), the mock able to answer every outcome below so the page can be built and tested
  without the API.

Out of scope (each with its reason):

- **Preview, history and rollback**: CLT-222 (T20).
- **Deleting the old publish code** (the delivery banner on other pages, the delivery status provider, the
  `/api/publishing` client and its mock): CLT-221 (T22). They stay in place, unused by this page.
- **AI publish approval requests** (CLT-145): a separate ticket.
- **Any API change**: none needed; the contract is the API's.

## Ticket requirements mapping

| Ticket AC | Requirement | Story |
| --- | --- | --- |
| AC1 live revision, when, by whom, warnings; or "Nothing published yet" | FR-001, FR-002, FR-003 | US1 |
| AC2 confirm, then publish, then success with number and counts | FR-005, FR-006, FR-007 | US2 |
| AC3 (amended) failure in plain words, missing files with their apps, "did not change" unless part-way | FR-008 to FR-012 | US3 |
| AC4 another publish running: who started it | FR-004, FR-013 | US1, US3 |
| AC5 nothing to publish | FR-014 | US3 |
| AC6 purge warning: devices may take a few minutes | FR-003, FR-007 | US1, US2 |
| AC7 read-only users: no button | FR-015 | US1 |
| AC8 no delivery banner, no CMS/PUBLIC labels on this page | FR-016 | US1 |
| AC9 component tests for the six named cases | FR-018 | all |
| AC10 human session only | FR-017 | US2 |

## Clarifications

### Session 2026-11-25

Settled by the ticket, Miguel's hand-off comment and the contract (not reopened): the endpoints, their answers and error
codes; the running publish is named by its email (no display name, by decision); `live: null` means nothing published;
the POST is sent without a body; session cookie only; revision numbers may jump (failed attempts take numbers). Decisions
taken here, each derivable from those sources:

- D1 (AC3 amendment, generalised): the page says "the live content did not change" for every refusal the API answers,
  **except** when the answer says language files were already written: `details.liveChanged: true` (on any code,
  `PUBLISH_WRITE_FAILED` in practice), or a `PUBLISH_TAKEN_OVER` whose `details.written` is not empty or whose
  `details.indexWritten` is true. Then it says how many language files were already updated for app users and asks the
  editor to publish again. (The hand-off says `PUBLISH_TAKEN_OVER` "also reports `written` and `indexWritten`"; treating
  written files as live is the same rule the contract gives for `PUBLISH_WRITE_FAILED`.) Flagged for Miguel to confirm.
- D2: when the publish request gets **no answer** (network failure), the page cannot know whether the publish ran: it
  says so, does not claim the live content is unchanged, and reads the live status again. The same holds (amended by
  T012, from the code review) when the answer **cannot be trusted to say nothing was written**: a 2xx whose body can't
  be read (the publish ran), or a 5xx without one of the contract's publish codes (a gateway timeout or an unexpected
  server error while the synchronous publish may still be writing). Only the contract's codes and 4xx refusals say "did
  not change". A 401 keeps the app-wide "session expired" handling (the sign-in page replaces the signed-in shell).
  Flagged for Miguel to confirm: it narrows the hand-off's "for any other error, AC3 stands" for 5xx answers without a
  publish code.
- D3: the count in the part-way message is the number of entries in `details.written` (the language files written);
  the page writes it itself rather than relying on the server's wording.
- D4: on success the page shows the new revision as live straight from the answer and clears any running publish,
  then reads the status again so that a read still out from before the publish can't bring the old revision back
  (amended by T014, from the code review). After a `PUBLISH_RUNNING` refusal or any failure it reads the live status
  again, so the running notice and the live revision are current.
- D5: the running notice (AC4 before anyone clicks) offers "Check again", which reads the live status again; the page
  does not poll.
- D6: the delivery banner is hidden on the Publish page only (AC8 "on this page"); other pages keep it until CLT-221.
- D7: times are shown in the viewer's local time, the same format as elsewhere in the app.

`/speckit-clarify` (2026-11-25) found no critical ambiguity left to ask: scope, roles, states, failure handling and
security are settled by the sources above and D1 to D7; D1 and D2 are flagged for Miguel in the hand-over, not
blocking.

## User Scenarios & Testing

### User Story 1 - See what is live (Priority: P1)

Anyone signed in opens Publish and sees which revision is live, when and by whom it was published, any warning on it,
and any publish running now.

**Why this priority**: an editor must know what app users get before publishing, and it is the whole page for
contributors.

**Independent Test**: `PublishPage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** revision 3 is live, published by `editor@curiouslearning.org`, **When** I open `/publish`, **Then** a region
   "Live revision" shows "Revision 3", the time it finished and "by editor@curiouslearning.org", and its languages and
   apps counts.
2. **Given** nothing was ever published, **Then** the region says "Nothing published yet".
3. **Given** the live revision carries the `CDN_PURGE_FAILED` warning, **Then** the region shows the warning's message
   and says devices may take a few minutes to see the change.
4. **Given** a publish by `other@curiouslearning.org` is running, **Then** the page says a publish by
   other@curiouslearning.org is running and since when, and the Publish button is disabled; "Check again" reads the
   status again.
5. **Given** I am a contributor, **Then** I see the live revision but no Publish button.
6. **Given** the page, **Then** no "Delivery status" banner and no "CMS reconciliation", "PUBLIC" or "CMS bucket" text is
   shown.
7. **Given** the status fails to load, **Then** the error and "Try again" are shown; trying again loads it.

### User Story 2 - Publish (Priority: P1)

An editor presses Publish, confirms, and sees that it worked.

**Independent Test**: `PublishPage.spec.tsx` (mock API) and `http/revisions.spec.ts` (HTTP client).

**Acceptance Scenarios**:

1. **Given** I am an editor (role user or admin), **When** I press Publish, **Then** a confirmation dialog asks whether
   to publish to app users; cancelling sends nothing.
2. **Given** I confirm, **Then** the button shows that publishing is in progress and is disabled until the answer.
3. **Given** the publish succeeds as revision 4 with 2 languages and 3 apps, **Then** the page says "Published revision
   4: 2 languages, 3 apps" and the live region shows revision 4.
4. **Given** the publish succeeds with the `CDN_PURGE_FAILED` warning, **Then** the success also says devices may take a
   few minutes to see the change.
5. **Given** the HTTP client, **Then** it publishes with `POST /api/revisions` with no body and no bearer token, the
   browser's session cookie only, and reads the status with `GET /api/revisions/live`.

### User Story 3 - Understand a failed publish (Priority: P1)

When a publish is refused or fails, the editor learns why in plain words and whether app users are affected.

**Independent Test**: `PublishPage.spec.tsx` (mock API), `model/publishOutcome.spec.ts` (pure mapping).

**Acceptance Scenarios**:

1. **Given** files are missing (422 `MISSING_FILES`), **Then** the page shows the server's message, lists each missing
   file with its app (and language), and says the live content did not change.
2. **Given** another publish is running (409 `PUBLISH_RUNNING`), **Then** the page says who started it and when, and
   that the live content did not change.
3. **Given** nothing is publishable (422 `NOTHING_TO_PUBLISH`), **Then** the page says there is nothing to publish
   (the server's message) and that the live content did not change.
4. **Given** the publish stopped part-way with 1 language file written (503 `PUBLISH_WRITE_FAILED`,
   `liveChanged: true`), **Then** the page says 1 language was already updated for app users and asks to publish again,
   and does **not** say the live content did not change.
5. **Given** `PUBLISH_WRITE_FAILED` with `liveChanged: false`, `STORAGE_UNAVAILABLE` or `PUBLISH_INTERRUPTED`, **Then**
   the page asks the editor to try again and says the live content did not change.
6. **Given** `V2_INVALID_FILE`, **Then** the page shows a generic message (the generated files failed their check, ask a
   developer, with the revision number) and says the live content did not change.
7. **Given** `PUBLISH_TAKEN_OVER` with files written, **Then** the page says how many language files were already
   updated and asks to publish again; with nothing written it says the live content did not change.
8. **Given** a 4xx refusal without a known code (for example 403 for a role), **Then** the page shows the server's
   message and says the live content did not change.
9. **Given** the request gets no answer, or a 5xx without a known code, or a success it can't read (D2), **Then** the
   page says it could not tell whether the publish ran and to check the live revision, and reads the status again.

### Edge Cases

- A live revision with `summary: null` (not expected for a published one): the counts are left out.
- Revision numbers jump (3 → 5): shown as the API gives them.
- A missing file without `appId` or `langCode`: the path alone is listed.
- Publish while the status is still loading: the button is not shown until the status is loaded.
- Pressing Publish twice: the button is disabled while a publish is in flight.

## Requirements

### Functional Requirements

- **FR-001**: The page MUST read the live status (`live`, `running`) when it opens and show it in a region named "Live
  revision".
- **FR-002**: With a live revision, the page MUST show its number, finish time, publisher's email and, when present, its
  languages and apps counts. Without one, "Nothing published yet".
- **FR-003**: The page MUST show every warning stored on the live revision; for `CDN_PURGE_FAILED` it MUST add that
  devices may take a few minutes to see the change.
- **FR-004**: With a running publish, the page MUST say who started it (email) and when, disable Publish, and offer
  "Check again".
- **FR-005**: Publish MUST open a confirmation; only confirming sends the publish.
- **FR-006**: While the publish is in flight, the button MUST be disabled and say it is publishing.
- **FR-007**: On success, the page MUST say "Published revision N: X languages, Y apps", show the CDN warning sentence
  when the answer carries it, and show N as the live revision.
- **FR-008**: On a refusal, the page MUST show the reason in plain words in an alert, and MUST say "The live content did
  not change." unless D1 applies.
- **FR-009**: For `MISSING_FILES`, the page MUST list each missing file's path with its app and language.
- **FR-010**: When D1 applies, the page MUST say how many language files were already updated for app users and ask the
  editor to publish again, and MUST NOT say the live content did not change.
- **FR-011**: `STORAGE_UNAVAILABLE`, `PUBLISH_INTERRUPTED` and `PUBLISH_WRITE_FAILED` without written files MUST ask the
  editor to try again; `V2_INVALID_FILE` MUST show a generic message with the revision number.
- **FR-012**: With no answer, a 5xx without a known code, or an unreadable 2xx, the page MUST say the outcome is
  unknown and read the live status again (D2).
- **FR-013**: For `PUBLISH_RUNNING`, the page MUST say who started the running publish and when, and read the live
  status again.
- **FR-014**: For `NOTHING_TO_PUBLISH`, the page MUST say there is nothing to publish.
- **FR-015**: Only editors (roles `user` and `admin`) MUST see the Publish button; contributors see the page without it.
- **FR-016**: The page MUST NOT show the delivery banner, the CMS reconciliation and PUBLIC publishing details, or the
  CMS/PUBLIC bucket labels.
- **FR-017**: The client MUST publish with the session cookie only, with no `Authorization` header and no body.
- **FR-018**: Component tests MUST cover: never published, success, failure with missing files, running, nothing to
  publish, read-only user (AC9), plus the part-way failure (AC3 amendment).
- **FR-019**: The page and the confirmation MUST pass an automated accessibility check with no violations.

### Key Entities

- **Revision**: number, state (`running`, `published`, `failed`), startedBy (email), startedAt, finishedAt, summary
  (languageCount, appCount, or null), warnings (code `CDN_PURGE_FAILED`, message).
- **Running publish**: number, startedBy, startedAt, releasesAt.
- **Live status**: `live` (a Revision or null) and `running` (a Running publish or null).
- **Publish outcome** (page model): published (a Revision), or failed (plain message, whether the live content changed
  or is unknown, the missing files, the running publish).

## Success Criteria

### Measurable Outcomes

- **SC-001**: An editor sees which revision is live, and who published it, without leaving the page or opening another
  tool.
- **SC-002**: Every outcome the API can answer to a publish (1 success shape, 10 refusal codes, no answer) produces a
  message that says whether app users are affected; none produces a blank or technical-only message.
- **SC-003**: No editor is told "the live content did not change" when language files were already written.
- **SC-004**: Contributors can never start a publish from the page.

## Assumptions

- The API on the test environment is spec 032 as merged (cl-cms-express-api `main`). The CDN purge is a no-op until
  CLT-216, so the warning will not appear on test yet.
- "Editor" means role `user` or `admin`, as the existing `canEdit` helper and the contract's `x-roles` say.
- The old delivery status keeps loading in the signed-in shell for the other pages until CLT-221.

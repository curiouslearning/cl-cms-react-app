# Feature Specification: Publish page: preview, history and rollback

**Feature Branch**: `claude/clt-222-publish-history-b010e9` (from `origin/main`, `3fd5b67`)

**Created**: 2026-12-02

**Status**: Draft

**Jira**: [CLT-222](https://curiouslearning.atlassian.net/browse/CLT-222) ("[CMS] Manifest v2 · CMS app · Publish
page: preview, history and rollback", epic CLT-198, draft id T20). Blocked by CLT-211 (the basic Publish page, on
`main`, spec 021) and CLT-220 (the API, cl-cms-express-api PR #28, **open, not merged**).

**Roadmap**: Manifest v2 cut-over (epic CLT-198), phase P3.

**Input**: CLT-222's acceptance criteria (AC1 to AC8) and the API contract of the API's spec 036
([contracts/revisions-api.md](contracts/revisions-api.md), copied from `cl-cms-express-api` branch `clt-220`, head
`7409e8c`).

## Scope

In this repository, front end only. The Publish page of spec 021 (`/publish`) gets three more parts:

- **Preview**: what a Publish now would change for app users, language by language, then the problems that keep apps
  or languages out. Publish is disabled with "Nothing to publish" when nothing would change, and its confirmation says
  how many languages and apps will be live.
- **Rollback banner**: when the live revision is a rollback, a warning that the next Publish publishes the current CMS
  data, including whatever was rolled back.
- **History**: every revision, newest first, a page at a time, with "Roll back to this" (and a confirmation) on older
  successful revisions for editors. A refused rollback says why; for missing files it lists the apps they belong to.
- The client (`CmsApi.revisions`, types, HTTP client, in-app mock) gains the preview, the history, one revision and the
  rollback, and `rollbackOf` on every revision. The mock answers every outcome below.

Out of scope (each with its reason):

- **API logic**: CLT-220 (the ticket's own out-of-scope line).
- **A screen for one revision's files and stored JSON** (`GET /api/revisions/{number}`, `include=json` for admins): no
  acceptance criterion asks for it. The client and mock get the call so a later ticket can use it (I7).
- **Deleting the old publish code** (delivery banner, delivery status, `/api/publishing`): CLT-221. The new parts are
  new files that do not import any of it.
- **Checking against the real API**: only after PR #28 merges; built and tested against the mock and the copied
  contract.

## Ticket requirements mapping

| Ticket AC | Requirement | Story |
| --- | --- | --- |
| AC1 preview: changes grouped by language, then problems | FR-001 to FR-005 | US1 |
| AC2 nothing to publish: Publish disabled with "Nothing to publish" | FR-006 | US1 |
| AC3 publish confirm shows how many languages and apps will be live | FR-007 | US1 |
| AC4 live revision is a rollback: banner about the next Publish | FR-008, FR-009 | US2 |
| AC5 history newest first (number, who, when, summary, state); "Roll back to this" with a confirm on older successful revisions | FR-010 to FR-014 | US2, US3 |
| AC6 rollback refused for missing files: list the missing apps | FR-016 | US3 |
| AC7 read-only users see everything without action buttons | FR-018 | all |
| AC8 component tests: nothing to publish, preview with changes, rollback, refused rollback, rollback banner | FR-020 | all |

## Clarifications

### Interpretations made in this spec (from the ticket, the contract and spec 021; none is a new product decision)

- **I1. "Nothing to publish"** is the API's `anythingToPublish: false` (spec 036 I8: no publishable language, or no
  change). The page does not compute it; it says which of the two it is from the summary's language count (T012).
- **I2. "Disabled"** keeps spec 021's pattern: the button stays focusable and is `aria-disabled` (spec 021 T013), and
  "Nothing to publish" is shown next to it and read as its description.
- **I3. When the preview can't be read** (a load failure, or `422 V2_INVALID_FILE` from the generator), the page says
  so with a retry, and Publish stays available with spec 021's confirmation (no counts): the publish itself is the
  authority and reports its own refusal. Disabling it would block publishing on a preview error.
- **I4. The confirm's counts** are the preview's `summary` ("2 languages and 5 apps will be live").
- **I5. "Older successful revisions"** are revisions in state `published` other than the live one (the live revision
  is the highest published number, so every other published revision is older). Failed and running revisions, and the
  live one, have no "Roll back to this" (the API would refuse them: `ROLLBACK_TARGET_NOT_PUBLISHED`,
  `ROLLBACK_TARGET_LIVE`).
- **I6. The history's "state"** shows Published, Failed (with the error's message) or Running, marks the live revision
  "Live", and a rollback says "Rollback of revision N".
- **I7. One revision's detail** (`GET /api/revisions/{number}`) is added to the client and mock only (see Scope).
- **I8. Missing apps for a refused rollback** (AC6) are the distinct (language, app) pairs of the `MISSING_FILES`
  entries, each with its missing files. An entry without an app is listed by its file alone.
- **I9. Other rollback outcomes** use spec 021's plain words where the code is the same (running publish, taken over,
  storage, write failure, interruption, invalid file, no answer, unknown answer) and add: not published
  (`ROLLBACK_TARGET_NOT_PUBLISHED`), already live (`ROLLBACK_TARGET_LIVE`) and not found (404).
- **I10. A successful rollback** says "Rolled back to revision N as revision M: X languages, Y apps." and shows its
  warnings; `RESTORED_INACTIVE_LANGUAGE` adds that app users get a language the CMS no longer has active.
- **I11. After a publish or a rollback**, success or failure, the page reads the live revision, the preview and the
  history's first page again (spec 021 D4 extended), so they never show the state before it.
- **I12. History paging**: the first 20 revisions, then "Show more" loads the next 20 (contract `limit`/`offset`).
- **I13. Problems** are shown in plain words per problem code (`missing-runtime`, `invalid-engine-settings`,
  `missing-book-pack`, `missing-icon`, `pack-not-ready`); an unknown code is shown by its code.

### Session 2026-12-02 (`/speckit-clarify`)

Coverage scan (scope, roles, data, errors, edge cases, accessibility, completion signals) against the ticket, the
copied contract and spec 021: no ambiguity is left that the ticket and I1 to I13 do not settle, so no question was
asked. Checked from the code and contract:

- Q: Does the ticket's "read-only users" mean contributors? → A: Yes. The CMS has three roles; `admin` and `user` are
  editors (`canEdit`), `contributor` is read-only, and the API refuses rollback to contributors (`x-roles`).
- Q: Can "Roll back to this" be offered on a revision newer than the live one? → A: No such revision exists: the live
  revision is the highest published number (I5).
- Q: Does the confirm need fresh counts at the moment of publishing? → A: No: the TL decided there is no preview token;
  the confirm shows the preview's counts (spec 036 decisions) and the publish uses the data as it is then.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An editor sees what will change and publishes it (Priority: P1)

**Why this priority**: it prevents mistakes before they reach app users.

**Independent Test**: render the page with a mock whose current data differs from the live revision; read the preview;
publish and check the confirmation's counts.

**Acceptance Scenarios**:

1. **Given** the current data differs from the live revision, **When** anyone signed in opens the page, **Then** the
   preview lists each changed language (added, dropped with its reason, or changed with the fields that changed) and,
   under it, its added, dropped and changed apps (title change, pack changes with ids and versions, other changed
   fields, order change) (AC1).
2. **Given** apps switched on in active languages can't be published, **When** the page opens, **Then** after the
   changes the preview lists each problem with its language, app and the reason in plain words (AC1).
3. **Given** nothing was ever published, **When** the page opens, **Then** the preview says it compares with no
   revision and lists what would be published (AC1).
4. **Given** nothing would change, **When** an editor opens the page, **Then** the preview says "Nothing to publish"
   and the Publish button is disabled and described by it (AC2, AC8 "nothing to publish").
5. **Given** something would change, **When** an editor presses Publish, **Then** the confirmation says how many
   languages and apps will be live (AC3, AC8 "preview with changes").
6. **Given** the preview couldn't be read, **When** an editor opens the page, **Then** it says so with a retry and
   Publish still works with the plain confirmation (I3).
7. **Given** a publish finished, **When** the page shows its outcome, **Then** the preview and history are read again
   (I11).

---

### User Story 2 - Anyone sees the history and whether the live revision is a rollback (Priority: P2)

**Independent Test**: seed published, failed and rollback revisions; read the history and the banner.

**Acceptance Scenarios**:

1. **Given** several revisions, **When** the page opens, **Then** the history lists them newest first with number, who,
   when, summary and state; the live one is marked; a failed one shows its error's message; a rollback says of which
   revision (AC5).
2. **Given** more revisions than one page, **When** the user presses "Show more", **Then** the next page is added below
   (I12).
3. **Given** the live revision is a rollback of N, **When** the page opens, **Then** the live revision says "Rollback of
   revision N" and a banner warns that the next Publish publishes the current CMS data, including whatever was rolled
   back (AC4, AC8 "rollback banner").
4. **Given** the live revision is not a rollback, **Then** there is no banner.

---

### User Story 3 - An editor rolls back to an older revision (Priority: P2)

**Independent Test**: seed two published revisions; roll back to the older; check the confirmation, the new live
revision and the refusals.

**Acceptance Scenarios**:

1. **Given** an older published revision, **When** an editor presses its "Roll back to this", **Then** a confirmation
   names the revision and its counts and says the CMS content does not change; confirming makes a new revision, shows
   "Rolled back to revision N as revision M: …", and the live revision, banner, preview and history update (AC5, AC8
   "rollback").
2. **Given** the rollback is refused because files are missing, **Then** the page says the rollback was refused, lists
   each missing app with its language and files, and says the live content did not change (AC6, AC8 "refused
   rollback").
3. **Given** a rollback restored a language that isn't active in the CMS, **Then** the success shows the warning (I10).
4. **Given** the rollback is refused for another reason (running publish, target not published, already live, not
   found, storage, write failure, no answer), **Then** the page says so in plain words and whether app users are
   affected (I9).
5. **Given** the editor cancels the confirmation, **Then** nothing is sent.

### Edge Cases

- A history or preview read fails: that section shows the error with a retry; the rest of the page still works.
- A publish is running: Publish and every "Roll back to this" are disabled (`aria-disabled`), as Publish is in spec 021.
- While a publish or rollback is in flight, the other actions do nothing (one action at a time).
- A late preview or history answer from before an action must not replace the newer one.
- Revisions without a summary show no counts.
- A revision sent without `rollbackOf` (the API before PR #28) reads as not a rollback.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The page MUST show a Preview section, readable by every role, with what a Publish now would change.
- **FR-002**: The preview MUST say which revision it compares with, "the live revision N" (and "a rollback of N" when it
  is one), or that nothing was published yet.
- **FR-003**: The preview MUST group changes by language: added; dropped with its reason (not active, no visible apps,
  deleted); or changed, naming its changed fields; each with its added, dropped and changed apps.
- **FR-004**: Each changed app MUST show its title change (old → new), each pack change (kind, old and new id with
  version when known, or none), and other changed fields; a language whose app order changed MUST say so with the new
  order.
- **FR-005**: After the changes the preview MUST list every problem: the language, the app and the reason in plain
  words (I13).
- **FR-006**: With nothing to publish (I1), the Publish button MUST be disabled and described by "Nothing to publish".
- **FR-007**: The Publish confirmation MUST say how many languages and apps will be live, from the preview (I4); without
  a preview it keeps spec 021's text (I3).
- **FR-008**: The live revision MUST say "Rollback of revision N" when it is one.
- **FR-009**: When the live revision is a rollback, the page MUST show a warning banner that the next Publish publishes
  the current CMS data, including whatever was rolled back.
- **FR-010**: The page MUST show a History section listing revisions newest first, 20 at a time with "Show more".
- **FR-011**: Each history entry MUST show its number, who started it, when, its summary (when it has one), its state,
  "Live" for the live revision, "Rollback of revision N" for a rollback, and a failed one's error message.
- **FR-012**: Each published revision other than the live one MUST offer editors "Roll back to this" (named with its
  number for screen readers).
- **FR-013**: Rolling back MUST ask for confirmation naming the revision and its counts, and saying the CMS content does
  not change; cancelling sends nothing.
- **FR-014**: A rollback MUST be sent from the signed-in session (as publish, spec 021 FR-017).
- **FR-015**: A successful rollback MUST be announced with the target, the new number and its counts, plus its warnings
  (I10).
- **FR-016**: A rollback refused for missing files MUST list each missing app with its language and its files (I8), and
  say the live content did not change.
- **FR-017**: Every other refusal MUST be shown in plain words with whether app users are affected (I9).
- **FR-018**: Contributors MUST see the preview, banner and history without Publish or "Roll back to this".
- **FR-019**: After a publish or rollback the page MUST read the live revision, preview and history again (I11); a late
  answer from before MUST NOT replace a newer one.
- **FR-020**: Component tests MUST cover nothing to publish, a preview with changes, a rollback, a refused rollback and
  the rollback banner; the new sections MUST pass jest-axe.
- **FR-022** (review, T019): The preview MUST be readable again on request ("Refresh preview"), so content changed
  while the page is open is not blocked by a stale "Nothing to publish".
- **FR-021**: The client MUST offer the preview, the history page, one revision (with JSON for admins) and the rollback
  over HTTP and in the mock, matching the copied contract; the mock MUST produce every rollback outcome above.

### Key Entities

- **Revision** (spec 021) gains **rollbackOf**: the revision a rollback put back, or none.
- **Preview**: the compared revision, the summary that would be live, whether anything would be published, the
  language changes and the problems.
- **Language change / app change / pack change / problem**: as the contract defines them.
- **History page**: revisions with their failure's code and message, and the total.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor can tell from the page alone, before publishing, every language and app that would be added,
  dropped or changed, and every app left out with its reason.
- **SC-002**: An editor can undo a bad publish in three actions (find the revision, Roll back to this, confirm).
- **SC-003**: Every action is reachable and operable by keyboard, every button has a name that says what it acts on,
  and the page passes the automated accessibility check for all three roles.
- **SC-004**: All eight acceptance criteria have at least one automated test.

## Assumptions

- The API is PR #28's contract as copied; if review changes it before it merges, this spec and the client follow.
- The live revision on test today runs spec 032 (no `rollbackOf`, no preview or history routes): until PR #28 is
  deployed, the preview and history sections show their load failures there. That is expected and not handled further.
- Times are shown in the viewer's local time, as in spec 021.

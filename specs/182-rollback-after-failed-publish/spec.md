# Feature Specification: Offer the rollback to the live revision after a later attempt

**Feature Branch**: `182-rollback-after-failed-publish`

**Created**: 2026-12-29

**Status**: Draft

**Input**: Git Issue #182: "Rolling back to the last recorded revision is refused after a failed publish left other files
live". This folder is the web half: "The Publish page offers the rollback in the failed-attempt case."

**Issue**: [#182 in curiouslearning/cl-cms-express-api](https://github.com/curiouslearning/cl-cms-express-api/issues/182);
the API's half is the folder with the same number there.

**Requirements touched**: R-34 (live revision, history and rollback)

## Decision

**george, 2026-12-29**: the CMS refuses a rollback as "the target is live" only when no later attempt exists after the
live revision. When a later attempt exists (a higher-numbered revision in any state), rolling back to the live revision
is accepted: it writes that revision's files again and records a new revision. An attempt that wrote nothing also allows
it. A rollback while an attempt is running is still refused. Only a signed-in editor can roll back.

The web application follows: it offers "Roll back to this" on the live revision when the history shows a newer attempt,
and says why. This replaces "older published revisions only" (spec 025 AC5) for that case.

## Clarifications

### Session 2026-12-29 (answered by the agent; its assumptions, not product decisions)

- Q: Where does the reason show? → A: In the history, beside the button on the live revision. The confirmation repeats it
  in a form that reads alone.
- Q: Does a contributor see the reason? → A: No. It explains a button they don't have; the failed attempt itself shows in
  the history for everyone, as today.
- Q: What does the page do while the later attempt is still running? → A: The button shows disabled, like every other
  "Roll back to this" while a publish runs.
- Q: Which attempt does the reason name when several failed? → A: The newest one.
- Q: Does focus stay after the rollback? → A: Yes: the restored revision is then an older one and keeps its button.
- After the review: while the later attempt runs the reason is "Revision 4 is still running."; when the live revision is
  not loaded, the "Live revision" card says where to find it; and the page reads the live revision and the newest
  attempt again before it asks, and asks nothing when either changed (FR-006).
- Analyze (5 requirements, 7 tasks, all covered; no critical finding): the mock's story comes first in the tasks although
  it is the second by priority, as the page's cases run on it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Put the live revision back after a failed attempt (Priority: P1)

A publish failed after it had sent files to app users. The history shows it above the live revision. The editor rolls
back to the live revision from the history, knowing why that makes sense.

**Why this priority**: the page has no way to do this today, although app users may be getting the failed attempt's files.

**Independent Test**: open the Publish page with a failed revision above the live one and roll back to the live one.

**Acceptance Scenarios**:

1. **Given** a failed revision 4 above the live revision 3, **When** an editor opens the Publish page, **Then** revision
   3 has "Roll back to this" with the reason "Revision 4 was attempted after this one and may have left other files live.
   Roll back to put this revision's files back.", which a screen reader reads with the button.
2. **Given** the same, **When** the editor presses it, **Then** the confirmation says why in its own words, and that app
   users get revision 3 again as a new revision; after "Roll back", the page says "Rolled back to revision 3 as
   revision 5" and shows revision 5 as live.
3. **Given** the page is open and the live revision is the newest, **When** a publish fails, **Then** the live revision
   gets the button and the reason without reloading the page.
4. **Given** the live revision is the newest revision, **When** an editor opens the page, **Then** it has no "Roll back
   to this" and no reason, as today.
5. **Given** a contributor, **When** they open the page, **Then** no revision has "Roll back to this", and no reason
   shows.

---

### User Story 2 - The sample data follows the same rule (Priority: P2)

A developer or tester who uses the page without a server gets the same answers as from the server.

**Why this priority**: the page is tested against the sample data; a different rule there would hide faults.

**Independent Test**: roll back to the live revision in the sample data, with and without a later attempt.

**Acceptance Scenarios**:

1. **Given** a failed revision above the live one, **When** an editor rolls back to the live one, **Then** a new revision
   is recorded as a rollback of it.
2. **Given** nothing above the live revision, **When** an editor rolls back to it, **Then** the answer is
   `ROLLBACK_TARGET_LIVE` and no revision is recorded.
3. **Given** a publish is running, **When** an editor rolls back to the live revision, **Then** the answer is
   `PUBLISH_RUNNING`.

### Edge Cases

- A publish is running: the button on the live revision is disabled like every other "Roll back to this".
- Several failed attempts follow the live revision: the reason names the newest one.
- The history could not be read: no buttons show, as today.
- The live revision is on a later page of the history (20 or more failed attempts after it): the button shows with it
  once that page is loaded, and until then the "Live revision" card says so.
- The server is older than its half of this change: it still answers `ROLLBACK_TARGET_LIVE`, and the page says "Revision
  3 is already live."

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The page MUST offer editors "Roll back to this" on the live revision when the history's newest revision
  has a higher number than it.
- **FR-002**: The page MUST say why next to that button, naming the newest attempt, and tie the reason to the button for
  assistive technology.
- **FR-003**: The confirmation for the live revision MUST give the reason too; every other confirmation stays as it is.
- **FR-004**: The page MUST NOT offer it when the live revision is the newest, nor to a contributor.
- **FR-005**: The sample data's rollback MUST accept and refuse the live revision as the server does.

- **FR-006**: Before the confirmation the page MUST read the live revision and the newest attempt again, and when either
  changed MUST ask nothing, say so and show the current data. The time between this check and the rollback stays open
  until the server can refuse on the live number the editor saw (a follow-up).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a failed attempt an editor puts the live revision back in 2 presses (the button, then the
  confirmation), without reloading the page.
- **SC-002**: The page shows no accessibility violation with the button and its reason.
- **SC-003**: Every existing case of the Publish page passes unchanged.

## Assumptions

- "May have left other files live" is the right strength: the history doesn't say whether an attempt wrote files.
- A failed publish's own message keeps its advice ("Publish again"); it is not changed here.
- The API's half is released first, or together. The other way round does no harm (last edge case).

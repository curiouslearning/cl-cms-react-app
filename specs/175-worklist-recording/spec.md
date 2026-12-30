# Feature Specification: Record in the browser from the worklist (web)

**Feature Branch**: `41-worklist-slice2` (from `origin/develop` at `3f3eea2`)

**Created**: 2026-12-30

**Status**: Draft. Written and clarified by the agent from the issue, the living documents and the code. The scope is the
product owner's (30 Dec 2026); the clarify and analyze answers are the agent's.

**Input**: the web half of slice 2 of Git Issue #41, "F5 · Recording and upload worklist" (roadmap Stage 1): "Upload, or
record in the browser, straight onto the item."

**Issue**: curiouslearning/cl-cms-express-api#41. **API side**: `specs/175-worklist-recording` there (no code change; it
holds the decisions about placeholders). Slice 1 is `specs/041-recording-worklist`.

**Requirements touched**: **R-63** (recording in the browser). Read, not changed: **R-11** and **R-60** (uploads, notes,
versions), **R-02** (roles).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record a missing sound without leaving the CMS (Priority: P1)

An editor opens the upload of a listed item, records it with the microphone, listens, records again when it is not good,
and uploads it like a chosen file.

**Why this priority**: it is the part of the issue that is left and settled.

**Independent Test**: in the dialog of a word, record, stop, listen and upload; the word leaves the list.

**Acceptance Scenarios**:

1. **Given** the upload dialog, **When** the editor chooses "Record" and allows the microphone, **Then** the dialog says
   it records and for how long, and the same button, now "Stop", ends it.
2. **Given** a stopped recording, **Then** it can be played in the dialog, and "Record again" replaces it once the new one
   is stopped.
3. **Given** a recording, **When** "Upload recording" is chosen, **Then** it is sent with the note through the same upload as
   a chosen file, and what follows is the same.
4. **Given** a chosen file, **When** a recording is made, **Then** the recording takes its place; **given** a recording,
   **When** a file is chosen, **Then** the file takes its place. Only one is ever sent.
5. **Given** a recording under way, **When** "Upload recording" is chosen, **Then** nothing is sent and the dialog asks to
   stop first; **When** the dialog is closed, **Then** the microphone is let go and nothing is kept.
6. **Given** a recording that nears 5 MB, **Then** it stops by itself, the dialog says why, and it can be uploaded.

---

### User Story 2 - Know why recording is not possible (Priority: P1)

Where the browser cannot record, has no microphone or refuses it, the dialog says so in words, and choosing a file still
works.

**Why this priority**: a button that does nothing would look broken.

**Independent Test**: refuse the microphone; the reason shows and a file can still be uploaded.

**Acceptance Scenarios**:

1. **Given** a browser without recording, or with no format the CMS accepts, **Then** there is no "Record" button and the
   dialog says why.
2. **Given** permission refused, no microphone, or one in use, **Then** the dialog says which, "Record" can be tried again,
   and a file can be chosen.
3. **Given** the CMS as it is deployed, **Then** its own pages may ask for the microphone, and no other site's.

### Edge Cases

- The dialog is closed while the browser still asks for permission: a microphone given later is let go at once.
- The microphone is unplugged while recording: what was recorded until then is kept.
- Nothing was captured: the dialog says so, and an earlier recording stays.
- A failed upload keeps the recording and the note, as it keeps a file.
- While a recording uploads, it cannot be replaced.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The worklist's upload dialog MUST let an editor record, stop, listen and record again.
- **FR-002**: A recording MUST go through the upload a chosen file goes through, with the same size and type limits.
- **FR-003**: A recording MUST be made in a format the API accepts (WebM or Ogg); where there is none, FR-005 applies.
- **FR-004**: The microphone MUST be in use only between "Record" and "Stop" (or the dialog's closing).
- **FR-005**: Each reason why recording is not possible MUST be said in words, and choosing a file MUST stay possible.
- **FR-006**: All of it MUST be usable by keyboard and screen reader: the button keeps its focus from "Record" to "Stop"
  to "Record again", each change of state is announced once, and the running time is not read out.
- **FR-007**: The deployed site MUST allow the microphone to its own pages only.
- **FR-008**: No new dependency.

### Out of scope

- "To be created" placeholders: parked, see "Decisions for George".
- Recording in the library's panels and "Add" dialog, trimming, levels, or converting between formats.

### Key Entities

- **Recording (a take)**: a file in the dialog's memory until it is uploaded, replaced or the dialog is closed.

## Success Criteria *(mandatory)*

- **SC-001**: From a listed item to its own voice saved takes one dialog and no other program.
- **SC-002**: No path leaves the microphone on after the dialog is closed.
- **SC-003**: The start-up bundle does not grow by the recorder.

## Assumptions

- The formats browsers record: WebM (Chrome, Edge, Firefox, Safari from 18.4) or Ogg; older Safari records only MP4, which
  the API refuses.

## Decisions for George

Placeholders (what one is, who makes it, what may be published) are a product decision; the options and a recommendation
are in the API's `specs/175-worklist-recording/spec.md`. One more concerns this page:

- **D-A: recordings and iPhones.** A browser records WebM (or Ogg), which the CMS already accepts as an upload. The FTM
  schema's own text says that "MP3 or WAV plays everywhere", while WebM and Ogg vary on Safari and iOS. Options: (1) keep the browser's
  format, small files, possibly silent on older iPhones and iPads; (2) turn each recording into WAV in the browser,
  which plays everywhere and also lets older Safari record, with files about six to ten times larger and at most about
  50 seconds in 5 MB; (3) have the API turn every upload into MP3, which needs an audio tool on the server.
  **Built: (1)**, as it changes no rule. **Recommendation**: keep (1) if the apps are Android only; choose (2) before
  recordings made here reach iPhones.

## Clarifications

### Session 2026-12-30 (the agent's answers)

- Q: Its own dialog, or in the upload dialog? → A: In it: the issue says "upload, or record", and the note, the errors and
  what follows are the same.
- Q: What does "Upload recording" do while recording? → A: It asks to stop first: a take is heard before it is sent.
- Q: Does "Record again" drop the last take at once? → A: No, only when the new one is stopped, so a refused microphone
  loses nothing.
- Q: A time limit? → A: Only the 5 MB of every upload (more than five minutes at the browsers' usual quality).
- Q: The site forbids the microphone (`Permissions-Policy: microphone=()`). → A: It becomes `microphone=(self)`: without it
  the browser refuses every recording. A previewed game runs in a sandboxed frame with an origin of its own, which `self`
  does not cover, so nothing changes for games.
- Q: Share the file field with the library's? → A: Yes, it moves to `src/shared/ui` (slice 1's follow-up).
- **Folder number**: `175`, in both repositories. `041` is slice 1's merged folder, and 175 is a pull request's number, so
  no issue will need it.

### Analyze (2026-12-30, the agent's answers)

- Every requirement has a task: FR-001, 004, 005, 006 (T004), FR-002 (T005), FR-003 (T003), FR-007 (T002), FR-008 (no
  package change). No critical finding.
- "No path leaves the microphone on" (SC-002) had no named test: closing while asking and while recording are in T004.

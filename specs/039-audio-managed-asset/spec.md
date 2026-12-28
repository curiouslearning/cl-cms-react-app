# Feature Specification: Audio as a managed asset (web)

**Feature Branch**: `39-audio-managed-asset-web` (from `origin/develop` at `ae8a143`)

**Created**: 2026-12-28

**Status**: Ready (clarified)

**Input**: Git Issue #39 in curiouslearning/cl-cms-express-api (roadmap Stage 1, F3), the web part: the item's panel
shows the history of its recordings, and an editor replaces a recording with an optional note.

**Issue**: #39 in curiouslearning/cl-cms-express-api. The API's part is `specs/162-audio-managed-asset` there, on the
branch `39-audio-managed-asset`; it is released first.

**Requirements touched**: R-60 (new, in the API's PRD), R-11, R-58.

## User stories

### US1 - Hear and compare an item's recordings (P1)

1. Given a letter, word, syllable or sentence, when anyone opens "Recordings" in its panel, then every recording it ever
   had is listed, newest first (a letter's by sound), each with its number, when it was uploaded, its note and a player,
   and the one the apps get is marked "Served to the apps" in words.
2. Given an editor or admin, then each recording also names who uploaded it; a contributor does not see the email.
3. Given a recording from before versions were kept, then it says so instead of a name and a time.
4. Given an item without any recording, then the section says "No recordings yet".
5. Given the list fails to load, then the message and "Try again" show, and the rest of the panel works.
6. Given a recording is replaced, removed or accepted while the list is open, then the list follows.

### US2 - Replace a recording with a note (P1)

1. Given an editor, when they write in "Note about the recording (optional)" and pick a file, then the note is stored
   with the new recording and the field empties.
2. Given a failed upload, then the note stays in the field.
3. Given a letter's sound in the letter's edit dialog, then it takes a note the same way.

### US3 - Words that stay true (P2)

1. Given a delete or a removal, then the confirmation no longer says the audio is deleted: earlier recordings are kept.
2. Given an AI client's draft with a note, then "Waiting for review" shows the note.

## Requirements

- **FR-001** The client reads `GET /api/library/assets/:id/audio-versions` and keeps a file address only when it is on
  the API's own origin, as for media drafts; the `note` of a media draft is null from an API without it.
- **FR-002** The note goes as the multipart field `note` beside `file`, left out when empty; at most 500 characters.
- **FR-003** The mock follows the API: versions numbered per word, syllable, sentence or sound, from uploads and
  accepted drafts; none taken away by a removal; the uploader hidden from a contributor.
- **FR-004** The list is read only when the section is opened. No accessibility violations.

## Clarifications

- Q: Can an old recording be made the served one again? A: Not here (decided in the API's spec): download it and upload it.
- Q: Does the web show an old snapshot's recordings? A: No. The web has no screen that shows a snapshot's items; the API
  answers them (`GET /api/library/snapshots/:id/assets/:assetId/audio-versions`).
- Q: UI text recordings? A: Out of scope, as in the API: they have no versions and take no note.
- Q: A deleted item's recordings? A: Kept by the API; the web's list shows no deleted items, so no screen here.

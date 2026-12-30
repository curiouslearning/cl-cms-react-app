# Feature Specification: Build provenance, first part (web)

**Feature Branch**: `58-build-provenance` | **Created**: 2026-12-31 | **Status**: Draft
**Issue**: `curiouslearning/cl-cms-express-api#58` (roadmap F21, Stage 2). **Requirements**: R-66 (new), R-14, R-19, R-32.
**API part**: `specs/058-build-provenance/` in cl-cms-express-api, released first.

## User stories

### US1. See where a version came from (P1)

Anyone on the staff opens a version from Content versions and sees who uploaded it, when, and the ZIP's checksum.

1. **Given** Content versions, **when** I choose a version's number, **then** its page opens at `/inventory/versions/<id>`.
2. **Given** an uploaded version, **then** the page says it was uploaded as a ZIP and not built from a snapshot, and shows
   the uploader's user id and role, the time and the SHA-256 checksum.
3. **Given** a version uploaded before this was recorded, **then** what is missing reads "Not recorded".
4. **Given** an address that holds no version, **then** the page says so, without "Try again".

### US2. See what a published version was made from (P1)

1. **Given** a version a Publish sent, **then** the page names the newest such revision, its time, whether it is live and
   whether it was a rollback, and per language the games, a link to the library snapshot and how many library items were
   in each review state then.
2. **Given** a recorded language, **when** I press "Show the <n> library items", **then** each item's key, audio
   fingerprint, review state and recordings are listed as they were then.
3. **Given** a language that was not recorded, **then** it says "Not recorded".
4. **Given** a version no Publish has sent, **then** the page says so.

### US3. Open the snapshot (P2)

1. **Given** the link, **then** `/library/snapshots/<id>` shows when it was taken, its counts by type and its items.

## Requirements

- **FR-001**: people are shown by user id and role, never by name or email (the API sends nothing else).
- **FR-002**: a version's items are read only when asked for, one language at a time.
- **FR-003**: every role on the staff reads both pages; neither changes anything.
- **FR-004**: a Publish's warning that provenance was not recorded shows with the revision's other warnings.

## Clarifications (answered by the author)

- *Where does the link to the snapshot lead?* No screen shows a snapshot (R-14, left until after cutover by #78). A small
  read-only page for one snapshot is added so that the link leads somewhere; no list of snapshots is.
- *Which Publish?* The newest that sent the version. The API can answer for an older one; the page does not ask.
- *FR-004?* The Publish page already shows every warning's own sentence, so it needs no new wording.

## Not in this part

A version built from a snapshot (#56), a developer's read (#59), filling in older versions.

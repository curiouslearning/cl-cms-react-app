# Feature Specification: One "Games" number on Languages (web)

**Feature Branch**: `45-remove-old-model` (from `origin/develop` at `a74f073e`)

**Created**: 2026-12-31

**Status**: Draft. The clarify and analyze answers are the agent's; the product choices are the owner's (in the issue).

**Input**: the web half of part 1 of Git Issue #45, "Remove the old publishing model: routes first, tables later".

**Issue**: curiouslearning/cl-cms-express-api#45. **API side**: `specs/045-remove-old-model` there.

**Requirements touched**: **R-06** (the Languages table), **R-09** (deleting a language). Read, not changed: R-35 to R-37,
whose screens spec 044 removed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One number of games (Priority: P1)

Staff see on Languages how many games a language has, in one column, without the old model's split.

**Independent Test**: open Languages; the table has "Games" and neither "In production" nor "In development".

**Acceptance Scenarios**:

1. **Given** a language with 3 games, **When** Languages opens, **Then** its "Games" cell says 3.
2. **Given** a language with games, **Then** its "Delete" is off, and the reason gives the same number.
3. **Given** a language without games, **Then** "Delete" asks for a confirmation, as before.

### Edge Cases

- An API without `games` (the web released first, or only the API rolled back): the number is the sum of the two old counts,
  so a language with games never reads 0 and never offers "Delete".
- The API still answers `gamesInProduction`, `gamesInDevelopment` until part 2: the web ignores them when `games` is there.

## Requirements *(mandatory)*

- **FR-001**: The Languages table MUST show one "Games" column, the API's `games`, in place of the two old columns.
- **FR-002**: The delete rule and its reason MUST use the same number.
- **FR-003**: Nothing in the web app MUST read the two old counts, `autoAddManifest` or `autoAddedTo`, so that the API can
  stop sending them. **One exception, until part 2**: the client's decoder (`dto.ts`, `languageWithCounts`) reads the two
  counts when the answer has no `games`. Part 2, which removes the counts from the API, removes this fallback.
- **FR-004**: The contract snapshot MUST be the API's after part 1.

## Success Criteria *(mandatory)*

- **SC-001**: The two old names appear nowhere in the source but in the contract snapshot, the fixture it checks, and
  the decoder's fallback with its test (FR-003).

## Clarifications

### Session 2026-12-31 (the agent's answers)

- Q: Where does the column go? → A: Where the two were, after "Sentences".
- Q: What if `games` is missing? → A: The sum of the two old counts (the review of part 1; it was 0); see Edge Cases.
- Q: The mock's refusal to delete a language with games? → A: It keeps the API's words, which still give both numbers.

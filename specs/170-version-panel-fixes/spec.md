# Feature Specification: Language version panel: wrong-language draft and choices

**Feature Branch**: `170-version-panel-fixes` (from `origin/develop`)

**Created**: 2026-12-28

**Status**: Ready (clarified and analyzed by the agent; answers recorded below)

**Input**: GitHub issue #170 in curiouslearning/cl-cms-express-api ("F7 · Language version panel: wrong-language draft
and choices"), which follows #55 (`specs/055-language-version-from-library`).

**Issue**: #170 in curiouslearning/cl-cms-express-api. Roadmap: CMS Product Features, Stage 2, **F7**.

**Release**: web only. The API takes `choices` since #55, which is on its `develop`; it needs no change.

**Requirements touched**: **R-57** (another language's version of a gameplay document), **R-24** (the content page),
**R-46** (the new controls' accessibility).

## What is wrong today

- The panel keeps the target language as typed and the last answer apart. Switched while a check runs, the language
  is the new one when the old one's answer arrives: the page shows the old language's result, and "Create draft"
  stores the draft in the new language, which nobody checked.
- An item that several items of the target library could match is listed as "Needs a choice" with its candidates and
  blocks the draft. The page says it cannot choose; only the API can.

## User Scenarios & Testing

### User Story 1 - The draft is always for the language checked (Priority: P1)

An editor checks a language, changes their mind while the check runs and picks another. Nothing of the first check
shows, and a draft can only be made for a language (and a name) whose result is on screen.

**Independent Test**: hold the answer of a check for Hindi, pick Haitian Creole, let the answer arrive.

**Acceptance Scenarios**:

1. **Given** a check for language A is running, **When** the editor picks language B, or changes the name, **Then**
   A's late answer, a result or a refusal, is dropped: no result, no message, no "Create draft".
2. **Given** the same, **When** the editor presses "Check the library" at once, **Then** B is checked without waiting
   for A, and only B's answer shows, whichever arrives last.
3. **Given** a result on screen, **When** the editor presses "Create draft", **Then** the request carries the language,
   the name and the revision that were checked.
4. **Given** a draft is being created, **When** the editor looks at the language, the name or a choice, **Then** they
   can't be changed until the answer arrives, so the draft that opens is the one asked for.

### User Story 2 - Choose the item for a reference that needs a choice (Priority: P1)

Under "Needs a choice", each distinct item has a picker with the candidates the API returned. Once each has a choice
and nothing is missing, "Create draft" stores the draft with the choices.

**Independent Test**: in the mock, add the letter "C" to Hindi (the letter "c" is there), then check "English – ready
for 3.0.0" against Hindi: "c" and its sound need a choice.

**Acceptance Scenarios**:

1. **Given** items that need a choice, **When** the result shows, **Then** each distinct item has one picker, labelled
   by its kind and text, holding exactly its candidates in the API's order, with nothing chosen.
2. **Given** some items without a choice, or something missing, **Then** "Create draft" is not offered and the page says
   how many are chosen.
3. **Given** a choice for each and nothing missing, **When** the editor presses "Create draft", **Then** the request
   carries one choice per distinct item (its type, the source item and the chosen one) and the draft opens as before,
   its pairings marked "chosen".
4. **Given** choices made, **When** the same language is checked again, **Then** the choices still offered are kept, and
   one whose candidate is gone, or whose item no longer needs a choice, is dropped.
5. **Given** choices made, **When** the language changes, **Then** they are forgotten.

### Edge Cases

- A language picked, left and picked again while its first check runs: that first answer is still dropped.
- An item used in many places has one picker; the choice fills every place.
- More than 50 distinct items need a choice: every one has its picker (the cap of 50 listed rows stays for what is
  missing and for the pairings, which nobody has to act on row by row).
- The library changed between the check and the create: the API stores nothing and answers what is now missing or
  needs a choice (that result shows, saying that the draft was not created; the choices already sent stay with it), or refuses (its message shows; the
  choices are kept for the next check).
- The editor leaves the page, or the version shown changes, while the draft is being created: the toast still says it
  was created, and nothing opens (review M1).
- More than 1000 choices: the API refuses; its message shows.

## Requirements

- **FR-001** An answer to a check shows only while the language and the name it was asked for are still the ones
  picked, with no change in between; otherwise it is dropped, a refusal included (US1.1, US1.2).
- **FR-002** "Create draft" sends the language, name and revision of the check whose result is shown, never the
  fields' (US1.3); the fields are disabled while it runs (US1.4), and the pickers while
  any request runs, so that an answer never takes the focus off one mid-choice (review L5).
- **FR-003** `LanguageVersionInput` gains `choices` (`type`, `sourceId`, `targetId`), sent by the client only when
  given; the mock takes them as the API does: a choice overrides the match, is taken as given (`chosen`, with the
  target's text or null), and a wrong one is refused by the check of the filled document (422).
- **FR-004** One picker per distinct item that needs a choice, in a list by type, with the counts and the folded places
  as today (US2.1), uncapped.
- **FR-005** "Create draft" is offered when nothing is missing and every item that needs a choice has one (US2.2,
  US2.3); it sends the choices.
- **FR-006** Choices are kept, pruned or forgotten as US2.4 and US2.5 say.
- **FR-007** Each picker has a visible label that tells it from the others; the section stays axe clean.

## Success Criteria

- **SC-001** No order of answers makes a draft in a language other than the one whose result is on screen.
- **SC-002** An editor makes a language version whose references need choices without leaving the page.

## Clarifications

### Session 2026-12-28 (answered by the agent)

- Q: Must the library be checked again after choosing, before "Create draft"? → A: no. The API checks the filled
  document on the create as on a dry run and refuses a wrong choice (422), the editor has just seen each pairing they
  chose, and the created draft lists them all again. A draft is never served before an editor accepts it.
- Q: Is a check sent with the choices made so far? → A: no. A check says what the library matches by itself, so every
  item that needs a choice keeps its picker and a choice can be changed.
- Q: Stop the old check, or drop its answer? → A: drop it. It stores nothing, and the client has no way to cancel a
  request.
- Q: And a create's late answer? → A: the draft is stored by then, so it must be shown, not dropped; the fields are
  disabled while it runs, so there is no "other language" to be late for.
- Q: Preselect a single candidate? → A: no. The API did not take it by itself because the keys differ; the
  editor decides.
- Q: Two candidates with the same text? → A: a library's texts are unique by type, so only two sounds whose phonemes
  differ by their slashes ("k", "/k/") could read alike. A repeated name gets its position in
  the API's order, "c /k/ (1 of 2)" (review L1), so the selects can be told apart; the position does not say which is
  which. Follow-up: a real fix needs the API to return each candidate's key or the raw phoneme label.

### Analyze (answered by the agent)

- Coverage: FR-001, FR-002 → T001; FR-003 → T002, T003; FR-004 to FR-007 → T004 (FR-002's pickers too); documents →
  T005 to T010.
- The API's contract was read at its `origin/develop` (`docs/openapi.yaml`, `choices` with `maxItems: 1000`;
  `library.match.ts`): no API change.
- `specs/055-…` says "the page has no picker"; it is a merged folder and stays. The living documents change.

## Out of scope

- A picker for a missing item (nothing of that key in the target library), a partial version, storing the pairings.

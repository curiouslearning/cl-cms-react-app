# Feature Specification: CMS Pickers in the Content Form

**Feature Branch**: `009-cms-pickers` (stacked on `008-app-management`)

**Created**: 2026-10-14

**Status**: Draft (amended for QA round 1)

**Input**: User request (through the orchestrator): "when choosing letters or words, use the graphemes and words that
we have in the CMS". The user decided: pickers, with free text still allowed and flagged "not in CMS"; **no auto-fill**
between fields; audio picked from the CMS through public audio links.

The authoritative cross-project contract is copied verbatim to
[contracts/app-management-contract.md](./contracts/app-management-contract.md) (source:
`docs/app-management/contract.md`, draft v3, 2026-10-14). This feature implements **§5 "Content form"** and the
frontend side of §5's API fields (`publicAudioUrl`); §1–§4 are spec 008's.

## Clarifications

### Session 2026-10-14 (settled from the user's decisions and the contract; no human questions were needed)

- Q: May an editor type a value the CMS doesn't have? → A: Yes. Every picker accepts free text. A value not found in
  the content language's options shows a "Not in CMS" hint next to the field; it never blocks saving (contract §5).
- Q: Does picking a value fill other fields (for example the prompt's recording from its text)? → A: No. Picking one
  field never changes another (user decision, contract §5).
- Q: Which language's graphemes and words are offered? → A: The content's selected language (the form's "Content
  language"). Changing it reloads the options; the document's values are kept and the hints update.
- Q: What does an audio field store? → A: The chosen grapheme sound's or word's public audio link (`publicAudioUrl`),
  which the game can fetch without signing in (contract §5).
- Q: What do contributors see? → A: The values as read-only text, no pickers (contract §5).
- Q: Which fields become pickers? → A: Exactly the string fields the app's schema annotates with `x-cms-source`
  (`"grapheme"`, `"word"`, `"audio"`, or a list of them). Unknown values are ignored; a field with no known value stays
  a plain text field. FTM 2.1.0 annotates the stone's text (grapheme), the prompt's text (grapheme and word) and the
  prompt's recording (audio).

### QA round 1 (2026-10-14)

- Q: What does typing match in an audio list? → A: The option's label only. Matching the public link (hex ids,
  "public", "graphemes", "audio", the host) kept nearly every option for most letters (QA, major).
- Q: Where does the open list live? → A: Inside the page's landmarks, so the whole page passes the accessibility check
  with a list open (QA, minor: `region`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pick letters and words from the CMS (Priority: P1)

An editor building a Feed The Monster level types into a stone's letter or a prompt's text and sees the graphemes
(and, for the prompt, the words) the CMS has for the content's language. They choose one, or keep typing something the
CMS doesn't have, in which case the field says so without stopping them.

**Why this priority**: it is the user's request; it removes typos and letters the CMS has no sounds or images for.

**Independent Test**: open the seeded English content with a schema carrying `x-cms-source`, open a level and a
puzzle, type in a stone's text and choose a grapheme from the list; type a value the CMS doesn't have and see the hint.

**Acceptance Scenarios**:

1. **Given** a content in English whose schema marks a field `x-cms-source: "grapheme"`, **When** the editor focuses
   the field and opens its list, **Then** the list offers the texts of the CMS's English graphemes, and the field keeps
   its label and help text from the schema's `title` and `description`.
2. **Given** a field marked `["grapheme", "word"]`, **When** its list opens, **Then** the options come in two labelled
   groups, "Graphemes" and "Words".
3. **Given** a picker, **When** the editor types, **Then** the list narrows to options whose shown label contains the
   typed text (ignoring case; for an audio option that is its label, e.g. `b — /b/`, never its link), and choosing one
   (mouse, or arrow keys and Enter) writes its value to the field.
4. **Given** a picker, **When** the editor types a value that isn't an option, **Then** the typed value is the field's
   value (free text) and a non-blocking "Not in CMS" hint shows under the field; saving is not blocked by it.
5. **Given** a picker whose value is an option, or is empty, **Then** no hint shows.
6. **Given** the editor changes the content's language, **When** the new language's options arrive, **Then** the
   pickers offer the new language's graphemes and words, every value in the document is kept, and the hints are
   re-evaluated against the new language.
7. **Given** any number of picker fields in the document, **Then** the CMS's graphemes and words are requested at most
   once per language while the page is open, and a language chosen again reuses what was loaded.
8. **Given** the editor picks a value in one field, **Then** no other field changes (no auto-fill).
9. **Given** an app schema carrying `x-cms-source`, **Then** the Form tab is available, the document is checked in the
   browser exactly as without the annotation, and the server's problems still show on their fields (the annotation
   never affects validation).
10. **Given** no content language is chosen yet, **Then** the pickers behave as plain text fields with no hints, and
    the form says to choose the content language to pick from the CMS.
11. **Given** the CMS's graphemes or words can't be loaded, **Then** the form says so with a Retry button, the fields
    keep working as free text, and no "Not in CMS" hint shows (nothing is known).

---

### User Story 2 - Pick a recording from the CMS (Priority: P1)

An editor setting a prompt's recording opens its list and sees every grapheme sound and every word of the content's
language that has a recording in the CMS. They can play each one before choosing it. Choosing one writes its public
audio link into the document, which the game can play.

**Why this priority**: the prompt's recording must match the letter or word; picking it from the CMS replaces copying
URLs by hand.

**Independent Test**: open a puzzle of the seeded English content, open the prompt recording's list, play an option,
choose it, and check the document holds that option's public audio link.

**Acceptance Scenarios**:

12. **Given** a field marked `x-cms-source: "audio"`, **When** its list opens, **Then** it offers one option per
    grapheme sound with a recording (labelled with the grapheme and the sound, e.g. `a — /a/`) in a "Grapheme sounds"
    group and one per word with a recording in a "Words" group; sounds and words without a recording (or without a
    public audio link) are not offered.
13. **Given** the editor chooses an audio option, **Then** the field's value becomes that option's public audio link,
    and the field shows which CMS recording it is (its label).
14. **Given** an audio option in the open list, **When** the editor clicks its play control, **Then** the recording
    plays and the option is not chosen.
15. **Given** an audio field with a value, **When** the editor presses its "Play" button (keyboard or mouse), **Then**
    the value's recording plays; when it can't be played, the field says so.
16. **Given** an audio field whose value isn't one of the language's recordings (typed, pasted, or from another
    language), **Then** the "Not in CMS" hint shows, and saving is not blocked.

---

### User Story 3 - Contributors see values, not pickers (Priority: P2)

A contributor opens a content and sees every value, including the annotated ones, as read-only text.

**Why this priority**: contributors only read contents; editable pickers would suggest otherwise.

**Independent Test**: open the content as a contributor and check the annotated fields are read-only text.

**Acceptance Scenarios**:

17. **Given** a contributor opens a content, **Then** the annotated fields show their values as read-only text fields
    with no list, no hint and no play controls, and the CMS's graphemes and words are not requested.

---

### Edge Cases

- Matching is exact (case and spaces count): `A` is not the grapheme `a` and is flagged "Not in CMS".
- A text that is both a grapheme and a word appears in both groups; choosing either writes the same text.
- A grapheme with several sounds gives one audio option per sound that has a recording.
- An annotation on a property that isn't a string (or only unknown annotation values) is ignored: the field stays as
  it was.
- A schema without any `x-cms-source` requests nothing from the CMS's graphemes or words.
- The language is changed again before the first language's options arrive: only the current language's options are
  used.
- An API that doesn't send `publicAudioUrl` yet (built in parallel): graphemes and words still load and show
  everywhere in the CMS; they simply offer no audio options (see Assumptions).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The content form MUST render every string field whose schema carries a known `x-cms-source` value as a
  picker that accepts free text; its label and help text MUST still come from the schema's `title` and `description`.
- **FR-002**: `"grapheme"` MUST offer the texts of the content language's CMS graphemes and `"word"` its words' texts;
  with both, the options MUST appear in two labelled groups.
- **FR-003**: `"audio"` MUST offer each grapheme sound and each word of the content language that has a public audio
  link, labelled so the editor can tell them apart; the value written MUST be that public audio link; each option and
  the field's current value MUST be playable in the CMS.
- **FR-004**: A non-empty value not found among the field's options for the content language MUST show a non-blocking
  "Not in CMS" hint; nothing about it may block saving.
- **FR-005**: Options MUST be loaded once per language for the whole form (not per field), reused when a language is
  chosen again, and reloaded when the content language changes; values MUST be kept.
- **FR-006**: Picking a value MUST change only that field.
- **FR-007**: For contributors (read-only), annotated fields MUST render as read-only text and nothing MUST be loaded
  for them.
- **FR-008**: Every schema validator in the CMS frontend MUST know `x-cms-source` as an annotation keyword, so annotated
  schemas compile and are checked exactly as before.
- **FR-009**: The API types MUST carry `publicAudioUrl` (text or null) on grapheme sounds and words; the mock MUST give
  them plausible public links (null without a recording).
- **FR-010**: The pickers MUST keep the form as responsive as spec 008 requires with a full FTM document (spec 008
  FR-019, SC-004).
- **FR-011**: The pickers MUST be keyboard operable, have accessible names, and pass the automated accessibility check,
  including on the whole page with a list open (the list stays inside the page's landmarks).

### Key Entities

- **CMS source annotation** (`x-cms-source`): on a string property of the app's schema, where its value can be picked
  from: `grapheme`, `word`, `audio`, or a list of them.
- **Picker option**: a value the CMS offers for a field (a grapheme's text, a word's text, or a recording's public
  audio link), its label and its group.
- **Public audio link**: an address of a grapheme sound's or word's recording that anyone can fetch (contract §5).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor can set a stone's letter or a prompt's recording from the CMS without typing the whole value
  (type a few characters, choose with the keyboard or mouse).
- **SC-002**: However many picker fields are open, the content page requests the CMS's graphemes and words at most once
  per language per visit.
- **SC-003**: Spec 008's responsiveness checks for a full FTM document (150 and 600 levels) still pass within their
  limits with a schema carrying the annotations, and opening a puzzle with picker fields builds no options per field.
- **SC-004**: Every acceptance scenario above has at least one automated test, and the automated accessibility check
  reports no violations for the pickers (closed and with the list open).
- **SC-005**: The start-up bundle stays within the 150 kB budget; the pickers load with the content editor only.

## Assumptions

- The CMS's graphemes and words of a language come from the existing lists (`api.graphemes.list`, `api.words.list`),
  about 100 items per language (contract §5): no paging, no search on the server.
- **`publicAudioUrl` is tolerated when absent** while cl-cms-express-api spec 011 catches up: a missing field reads as
  `null` (no public link), a present one must be text or null. This keeps the graphemes and words pages working against
  an API without the field; the mock always sends it, as the contract says. (Decision recorded in research R4.)
- Playing a recording in the CMS uses the CMS's own audio address for a CMS option (it works in mock mode, where no
  server serves the public links) and the value itself otherwise; the game uses the public link.
- In mock mode the public audio links point at the configured API base (as the public content links do, spec 008);
  without a real API holding the same ids they don't play in the game.
- The mock seed's Feed The Monster app carries FTM content schema 2.1.0 (ftm-cms 702627c9), the released schema with
  the annotations (task T012). Its recording description says MP3 and WAV play everywhere; the Form tab shows it as the
  prompt recording's help text.

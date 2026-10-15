# Feature Specification: Graphemes and Words

**Feature Branch**: `007-graphemes-words`

**Created**: 2026-10-13

**Status**: Draft

**Input**: Orchestrator: "A global language selector, a Graphemes section and a Words section, implemented against the
Graphemes & Words cross-project contract v1 (cl-cms-express-api feature 009) in both the mock API and the HTTP API, so
the UI is fully usable in mock mode now and works with the real API later."

The authoritative API contract is copied verbatim to [contracts/graphemes-words-contract.md](./contracts/graphemes-words-contract.md).

## Clarifications

### Session 2026-10-13 (settled from the orchestrator's brief and the contract; no human questions were needed)

- Q: Where does the chosen language live, and how long? → A: One choice for the whole signed-in app, in the header's
  upper right. It is remembered per browser (it survives reloads and new tabs). Without a remembered choice, or when
  the remembered language no longer exists, it defaults to English (`en`, the code convention the Languages section
  already uses) if present, otherwise the first language in the list.
- Q: What happens when the language changes while a grapheme or word page is open (including "new")? → A: The person
  goes back to that section's list for the new language.
- Q: Who may change graphemes, sounds, phonemes and words? → A: Editors (admin and user), as the contract's writes
  require `EDITOR_ROLES`. Contributors see everything read-only and get no "New" buttons; `/graphemes/new` and
  `/words/new` show the existing not-authorized screen to them.
- Q: How are images and audio added to a new grapheme or word? → A: After its first save. Files belong to an existing
  grapheme, sound or word, so the "new" page saves the text first and then opens the saved item, where files can be
  added.
- Q: How does "Auto-fill from text" match? → A: Greedy longest match from the left, comparing letters without regard
  to case. At each position it takes the longest grapheme text of the language that matches and has at least one
  sound, and uses that grapheme's first sound. Spaces are skipped; any other character that no grapheme matches is
  skipped and named in a notice.
  The result replaces the current segments; the author can then adjust them.
- Q: When does the "segments don't spell the word" notice show? → A: When the segments' grapheme texts, joined in
  order, differ from the word's text (again without regard to case or spaces). It never blocks saving.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose the language I'm working on (Priority: P1)

A content author works on one language at a time. A language picker in the header, available on every signed-in page,
sets which language the Graphemes and Words sections show. The choice is kept when the author reloads or comes back
later in the same browser.

**Why this priority**: the Graphemes and Words sections are per language; without a chosen language they can't show
anything.

**Independent Test**: sign in, see "English" in the header picker, pick Swahili, reload: Swahili is still chosen.

**Acceptance Scenarios**:

1. **Given** a signed-in author with no remembered choice, **When** any page opens, **Then** the header shows a
   "Language" picker listing every language, with English chosen.
2. **Given** no English language exists, **When** the picker loads, **Then** the first language in the list is chosen.
3. **Given** the author picked Swahili, **When** the page is reloaded, **Then** Swahili is still chosen.
4. **Given** a remembered language that no longer exists, **When** the picker loads, **Then** the default rule
   (English, else the first language) applies.
5. **Given** the browser refuses access to its storage, **When** the picker loads or the author picks a language,
   **Then** the picker still works (the choice simply isn't remembered).
6. **Given** the languages can't be loaded, **When** the header shows, **Then** the picker area says so and offers a
   retry, and the rest of the app keeps working.

---

### User Story 2 - Maintain a language's graphemes (Priority: P1)

An editor keeps the list of graphemes (written units such as "c", "sh", "ane") for the chosen language: adds them,
edits their text and notes, attaches an illustrative image, and deletes the ones no word uses.

**Why this priority**: graphemes and their sounds are the building blocks of words.

**Independent Test**: in mock mode with English chosen, open Graphemes: the letters a–z are listed; create "sh", give
it an image, rename it, delete it.

**Acceptance Scenarios**:

1. **Given** English is chosen, **When** the author opens Graphemes, **Then** a table lists English's graphemes sorted
   by text, each with its sounds (as phoneme labels) and whether it has an image and whether its sounds have audio.
2. **Given** the Graphemes list is open, **When** the author picks another language, **Then** the list shows that
   language's graphemes (or says it has none).
3. **Given** the list, **When** the author activates a row (by pointer or by its link with the keyboard), **Then**
   `/graphemes/:id` opens for that grapheme.
4. **Given** an editor, **When** they choose "New grapheme", **Then** `/graphemes/new` opens; contributors see no such
   button.
5. **Given** the new-grapheme form, **When** the editor saves with an empty text, **Then** the form says the text is
   required and nothing is sent.
6. **Given** the new-grapheme form, **When** the editor saves "sh" with notes, **Then** the grapheme is created in the
   chosen language and its page opens.
7. **Given** a grapheme text that already exists in the language, **When** the editor saves it, **Then** the server's
   conflict message shows in the form.
8. **Given** an existing grapheme, **When** the editor changes its text or notes and saves, **Then** the changes are
   kept and confirmed.
9. **Given** an existing grapheme, **When** the editor deletes it and confirms, **Then** it is removed and the list
   opens; cancelling keeps it.
10. **Given** a grapheme whose sounds a word uses, **When** the editor deletes it and confirms, **Then** the server's
    "in use" (409) message shows and the grapheme stays.
11. **Given** a saved grapheme, **When** the editor uploads a PNG, JPEG or WebP image of at most 5 MB, **Then** a
    preview shows; they can replace it with another image or remove it (after confirming).
12. **Given** a file of another type or over 5 MB, **When** the editor picks it, **Then** the form explains why it was
    refused and nothing is uploaded; a refusal from the server (413, 415) shows its message.
13. **Given** a contributor, **When** they open a grapheme, **Then** they see its details, image and sounds but no
    controls that change them.
14. **Given** a grapheme page (or the new-grapheme page) is open, **When** the author picks another language, **Then**
    the Graphemes list opens.
15. **Given** an address of a grapheme that doesn't exist, **When** it opens, **Then** a "not found" message with a
    link back to the list shows.

---

### User Story 3 - Give graphemes their sounds (Priority: P2)

A grapheme can make several sounds ("c" → /k/, "c" → /s/). On a grapheme's page an editor lists its sounds, adds a
sound by choosing one of the language's phonemes or by creating a new phoneme on the spot, removes sounds, and records
audio for each sound.

**Why this priority**: words are built from sounds; a grapheme without sounds can't be used in a word.

**Independent Test**: open grapheme "c", add the new phoneme "/s/" (IPA "s"), upload an MP3 for it, play it, remove
it.

**Acceptance Scenarios**:

1. **Given** a grapheme page, **When** it opens, **Then** a "Sounds" section lists the grapheme's sounds in order, each
   with its phoneme label (and IPA when there is one) and whether it has audio.
2. **Given** an editor on a grapheme page, **When** they choose an existing phoneme of the language that the grapheme
   doesn't have yet and add it, **Then** the sound is added to the list.
3. **Given** an editor, **When** they create a new phoneme with a label (required) and an optional IPA, **Then** the
   phoneme is created in the language and added to the grapheme as a sound.
4. **Given** a phoneme label that already exists in the language, **When** the editor creates it, **Then** the
   server's conflict message shows and nothing else changes.
5. **Given** a sound, **When** the editor removes it and confirms, **Then** it disappears from the list.
6. **Given** a sound used by a word, **When** the editor removes it and confirms, **Then** the server's "in use" (409)
   message shows and the sound stays.
7. **Given** a sound, **When** the editor uploads an MP3, WAV, OGG or WebM file of at most 5 MB, **Then** the sound
   shows that it has audio and offers to play, replace and remove it.
8. **Given** a sound with audio, **When** the author plays it, **Then** the audio plays; when the editor removes it
   (after confirming), **Then** the sound shows no audio.
9. **Given** a file of another type or over 5 MB, **When** the editor picks it for a sound, **Then** the form explains
   why it was refused and nothing is uploaded.
10. **Given** a contributor, **When** they view the sounds, **Then** they can play audio but see no add, remove or
    upload controls.

---

### User Story 4 - Build words from sounds (Priority: P2)

An editor keeps the words of the chosen language. Each word has its text, optional audio, and an ordered list of
segments; each segment is one grapheme sound, so the app knows which sound each part of the word makes ("c (/k/)" in
"cat", "c (/s/)" in "city").

**Why this priority**: words are what the learning games show; their segments drive the phonics games.

**Independent Test**: in mock mode with English chosen, open Words: cat, dog and map are listed with `c·a·t` style
previews. Create "bat", auto-fill its segments, reorder and remove one with the keyboard, save, add audio, delete it.

**Acceptance Scenarios**:

1. **Given** English is chosen, **When** the author opens Words, **Then** a table lists English's words sorted by text,
   each with a segment preview (the grapheme texts joined by "·", e.g. `c·a·t`) and whether it has audio.
2. **Given** the Words list is open, **When** the author picks another language, **Then** the list shows that
   language's words.
3. **Given** the list, **When** the author activates a row, **Then** `/words/:id` opens; editors also get a "New word"
   button that opens `/words/new`.
4. **Given** the word form, **When** the editor saves with an empty text, **Then** the form says the text is required
   and nothing is sent.
5. **Given** the segment builder, **When** the editor adds a sound, **Then** a chip showing its grapheme text and
   phoneme label (e.g. "c (/k/)") is appended; two sounds of one grapheme show as distinct chips.
6. **Given** segments, **When** the editor moves a segment earlier or later or removes it, using buttons that work from
   the keyboard, **Then** the order changes accordingly and focus stays on a sensible control.
7. **Given** a word text, **When** the editor chooses "Auto-fill from text", **Then** the segments are replaced by the
   greedy longest match of the text against the language's graphemes, each with its grapheme's first sound; characters
   that match nothing are named in a notice.
8. **Given** segments whose grapheme texts don't spell the word text, **When** the builder shows, **Then** a
   non-blocking notice says so, and saving is still allowed.
9. **Given** a new word with text and segments, **When** the editor saves, **Then** the word is created with its
   segments in order and its page opens; a duplicate text shows the server's conflict message.
10. **Given** an existing word, **When** the editor changes its text or segments and saves, **Then** the changes are
    kept and confirmed.
11. **Given** an existing word, **When** the editor deletes it and confirms, **Then** it is removed and the list opens.
12. **Given** a saved word, **When** the editor uploads, plays, replaces or removes its audio, **Then** the same rules
    as for sound audio apply (types, 5 MB, confirmation before removing).
13. **Given** a contributor, **When** they open a word, **Then** they see its text, segments and audio (playable) but
    no controls that change them.
14. **Given** a word page (or the new-word page) is open, **When** the author picks another language, **Then** the
    Words list opens.

### Edge Cases

- The chosen language has no graphemes or no words: the list says so (and, for editors, how to add one).
- The chosen language's graphemes have no sounds: the segment builder has nothing to add and says so; auto-fill
  reports every character as unmatched.
- No languages exist at all: the picker says there are none and the Graphemes and Words sections ask for a language to
  be added first.
- A grapheme or word address belongs to another language than the chosen one: the page still shows it (it is reached
  by its id); picking a language returns to the list.
- Saving while a request is in flight: the save button is busy and a second submission is ignored.
- A file is picked and the upload fails (network, 413, 415, 5xx): the message shows; the previous file stays.
- The session ends during any of these actions: the app's existing session-expired handling applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The signed-in header MUST show a labelled language picker in its upper right, listing the languages from
  the existing languages API.
- **FR-002**: The chosen language MUST be shared by every signed-in page, remembered per browser, and default to
  English (`en`) when present, otherwise the first language. Storage failures MUST NOT break the picker.
- **FR-003**: The side navigation MUST offer "Graphemes" (`/graphemes`) and "Words" (`/words`) to every signed-in role.
- **FR-004**: The Graphemes and Words lists MUST show only the chosen language's items and follow a change of language.
- **FR-005**: Changing the language while a grapheme or word page (including "new") is open MUST open that section's
  list.
- **FR-006**: Editors MUST be able to create, edit (text, notes) and delete graphemes, with a confirmation before
  deleting; the server's conflict messages (duplicate text, grapheme in use) MUST be shown.
- **FR-007**: Editors MUST be able to upload, preview, replace and remove a grapheme's image (PNG, JPEG, WebP, ≤ 5 MB).
- **FR-008**: Editors MUST be able to add sounds to a grapheme by choosing an existing phoneme of its language or by
  creating a new phoneme (label required, IPA optional); remove sounds (with confirmation, showing an "in use"
  conflict); and upload, play, replace and remove each sound's audio (MP3, WAV, OGG, WebM, ≤ 5 MB).
- **FR-009**: Editors MUST be able to create, edit and delete words (with confirmation), and upload, play, replace and
  remove a word's audio with the same file rules.
- **FR-010**: The word form MUST include a segment builder: an ordered list of chips (grapheme text and phoneme label),
  adding any sound of the language's graphemes, removing and reordering segments with keyboard-operable controls (no
  drag and drop needed), "Auto-fill from text" (FR clarifications above), and a non-blocking notice when the segments
  don't spell the word.
- **FR-011**: Contributors MUST see graphemes, sounds and words read-only (audio still playable); the "new" addresses
  MUST show the existing not-authorized screen to them.
- **FR-012**: Files of a wrong type or over 5 MB MUST be refused before upload with an explanation; server refusals
  (413, 415) MUST show the server's message.
- **FR-013**: Both API implementations MUST provide the contract: the mock with the contract's rules and a seed of the
  26 English letters a–z (one phoneme and one sound each, no files) and a few English words (cat, dog, map) built from
  them; the HTTP client with the contract's paths, methods, bodies, multipart field `file`, DTOs and error envelope.
- **FR-014**: The new sections MUST load on demand with a loading state and the existing error boundary, and the
  start-up bundle budget MUST still be met.
- **FR-015**: Every new page and dialog MUST pass the automated accessibility check.

### Key Entities

- **Language**: the existing languages, keyed by code; the scope of everything below.
- **Grapheme**: a written unit of a language (text, notes, optional image) with an ordered list of sounds.
- **Phoneme**: a sound of a language: a label (e.g. "c" or "/k/") and an optional IPA transcription.
- **Sound**: one grapheme making one phoneme, with optional audio.
- **Word**: a text of a language with optional audio and an ordered list of segments; each segment is one sound.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In mock mode, an editor can create a word with three segments (via auto-fill) and audio in under two
  minutes, without leaving the word page.
- **SC-002**: Every acceptance scenario above has at least one automated test, and the automated accessibility check
  reports zero violations on every new page for each role whose screen differs.
- **SC-003**: Every request the HTTP client sends for these sections matches the contract's method, path and body
  exactly, as checked by contract tests against a fake server.
- **SC-004**: The start-up bundle stays within the 150 kB budget; the new sections add nothing to it.

## Assumptions

- The backend (cl-cms-express-api feature 009) is not built yet; the HTTP client is written to the contract and checked
  against a fake server only.
- Files are shown and played from the contract's authenticated GET routes, loaded by the browser with the session
  cookie, as content icons already are. The contract (updated) has the server send `Cache-Control: private, no-cache`
  and ignore unknown query parameters; the client also adds `?v=<version>` so a replaced file is never played from
  the browser cache.
- The contract (updated) gives every upload's answer: `PUT …/image` → `Grapheme`, `PUT …/sounds/:soundId/audio` →
  `Sound`, `PUT /api/words/:id/audio` → `Word`. The client decodes them and uses them instead of reading the item
  again.
- WAV files that browsers label `audio/x-wav`, `audio/wave` or `audio/vnd.wave`, WebM audio labelled `video/webm`, and
  MP3 labelled `audio/mp3` are accepted as audio (the contract stores them as `audio/wav`, `audio/webm` and
  `audio/mpeg`).
- Grapheme, phoneme and word changes do not count as content changes for the publishing status (the mock does not
  bump the CMS revision for them); publishing them is out of scope.
- Reordering a grapheme's sounds, and editing or deleting phonemes from the UI, are out of scope; the API clients
  still provide those contract endpoints.
- The FTM seeder and object storage drivers are backend concerns and out of scope here.

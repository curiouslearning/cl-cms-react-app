# Feature Specification: New reference kinds, web half (syllables and sentences)

**Feature Branch**: `114-reference-kinds` (from `origin/develop` at `3e5c816`)

**Created**: 2026-12-17

**Status**: Ready (clarified and analysed by the agent)

**Input**: Git Issue #114 "F9 · New reference kinds", its part "Web: schema builder and content form". A game's schema
can reference sentences and syllables of the language library, as it already references graphemes, words and sounds.
The API half merged into the API's `develop` (pull request #134, merge `63df276`; the API's
`specs/114-reference-kinds`): the definition format accepts `syllable` and `sentence` in a reference's `to`, documents
store and resolve them, usages list them and a referenced one cannot be deleted (409 `REFERENCED`).

**Issue**: #114 in curiouslearning/cl-cms-express-api; the folder number matches it (`specs/114-*` was free here). This
folder is the web half. Roadmap: CMS Product Features, Staged plan, Stage 2, F9.

**Requirements touched**: R-23 (the schema builder offers the new kinds), R-24 (the content form picks them and shows
their outdated references), R-12 (usages and the `REFERENCED` refusal name them). No new id. R-11, R-25, R-28 and R-38
are served by the API alone.

## Clarifications

### Session 2026-12-17 (clarify, answered by the agent from the issue, the API's spec 114, the code and the living documents)

- Q: UI text as a reference kind? → A: **No.** The API's spec 114 decided "later; out of scope" (games do not reference
  UI text today). The builder offers exactly the five kinds the API accepts.
- Q: In what order are the kinds offered and listed? → A: The API's canonical order, `grapheme, word, sound, syllable,
  sentence`: the builder's "Can point at" checkboxes, the picker's groups ("Graphemes", "Words", "Sounds",
  "Syllables", "Sentences") and the compiled schemas all follow it.
- Q: What does the picker show for a syllable or a sentence? → A: Its text, as for a word. A sentence's gloss is not
  shown (the public projection does not carry it either, and the picker filters on the label only). A syllable or
  sentence with a recording gets the play button, playing the signed-in `GET /api/{syllables,sentences}/:id/audio`.
- Q: When are syllables and sentences loaded? → A: Only when the schema has a reference allowing that kind, once per
  content language, like graphemes and words (the same per-language cache).
- Q: The reference type's label in the builder's type select names its kinds ("Reference (grapheme, word, sound)").
  → A: It names all five: "Reference (grapheme, word, sound, syllable, sentence)".
- Q: Does the mock follow the API? → A: Yes, as for the other kinds (DEVSPEC section 14): the mock's compiler emits
  `cms-syllable` and `cms-sentence` exactly as the API (appended after `cms-grapheme-sound`), resolves the two kinds to
  `{ type, id, text, audioUrl }` with `/api/public/{syllables,sentences}/:id/audio` URLs, lists their usages (the
  per-item routes and the library's `usedBy`) and refuses to delete a referenced one with 409 `REFERENCED`. The
  mock's language asset set stays empty as today (DEVSPEC section 26), so R-28 has nothing to change here.
- Q: Does the web change need API #134 released first? → A: Yes. The released API refuses the new kinds
  (`REFERENCE_TYPES_INVALID`), so a builder that offers them against it would only produce refusals. Per the release
  workflow the API releases first; until it has, `develop` here must not be released with this change.

### Analyze answers (2026-12-17)

- Q: The kinds are spelled out in eight places (`types.ts`, `compile.ts`, `cmsRefs.ts`, `cmsSources.ts`,
  `CmsRefField.tsx`, `NodeEditor.tsx`, `contentFlags.ts`, `usage-list.tsx`); is any left behind? → A: The two lists of
  kinds (`cmsRefs.ts`, `cmsSources.ts`, `compile.ts`) read `REFERENCE_KINDS`; the label maps are
  `Record<ReferenceKind, string>`, so TypeScript refuses a missing kind. `usage-list.tsx` is keyed by string and gets
  the two names explicitly, with a case.
- Q: Is each task green alone? → A: Yes. Widening `ReferenceKind` reaches every map keyed by it (label maps, the
  picker's options by kind), so T001 carries the kind, the mock (compiler, resolution, usages, delete guard), the names
  and the picker's model in one commit; no commit accepts a kind it cannot resolve or name. T002 then loads the lists
  in the content form.
- Q: The contract snapshot (`src/test/contract/openapi-schemas.json`) still lists three kinds. → A: T001 refreshes it
  from the API's `develop` with the refresh script, and a fixture with a `sentence` outdated reference proves it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An admin lets a reference field point at syllables and sentences (Priority: P1)

In the schema builder, an admin edits a reference field and ticks "Syllable" and/or "Sentence" under "Can point at".
The check passes and the version saves.

**Why this priority**: Without the kind in the definition, no document can reference a syllable or a sentence.

**Independent Test**: Open the builder, choose a reference field, tick "Sentence", and see the definition's `to`
change and the server check pass.

**Acceptance Scenarios**:

1. **Given** a reference field, **When** its editor opens, **Then** "Can point at" offers Grapheme, Word, Sound,
   Syllable and Sentence, in that order.
2. **Given** a reference allowing only graphemes, **When** the admin ticks "Sentence" and unticks "Grapheme", **Then**
   the field's `to` is `["sentence"]`, and the check reports no problem.
3. **Given** the type select of a new field, **When** it opens, **Then** the reference type reads "Reference
   (grapheme, word, sound, syllable, sentence)".
4. **Given** a definition with a sentence reference, **When** it is saved, **Then** the public schema holds the reserved
   definition `cms-sentence` exactly as the API emits it.

---

### User Story 2 - An editor picks a syllable or a sentence in a document (Priority: P1)

In the content form, a reference field that allows syllables or sentences offers the content language's syllables and
sentences, grouped, by text. Choosing one writes `{ type, id }`; one with a recording can be played.

**Why this priority**: It is the feature's purpose.

**Independent Test**: Open a content whose schema has a sentence reference, pick a sentence, save, and see the stored
`{ type: "sentence", id }`.

**Acceptance Scenarios**:

1. **Given** a field allowing syllables and sentences, **When** the picker opens, **Then** it lists the language's
   syllables under "Syllables" and its sentences under "Sentences", by text, and nothing else.
2. **Given** the picker, **When** the editor chooses a sentence, **Then** the document holds `{ type: "sentence", id }`
   and the field shows the sentence's text.
3. **Given** a chosen syllable with a recording, **When** "Play <text>" is pressed, **Then** its recording plays; a
   chosen one without a recording shows no play button.
4. **Given** a stored sentence reference the language does not have, **When** the form opens, **Then** it shows
   "Unknown sentence <id>" and is flagged.
5. **Given** a read-only form (contributor), **When** it opens, **Then** a stored syllable reference shows the
   syllable's text.
6. **Given** a schema whose references allow only graphemes, **When** the form opens, **Then** no syllable or sentence
   list is requested.

---

### User Story 3 - Outdated references, usages and delete refusals name the new kinds (Priority: P2)

Staff see a content's outdated syllable or sentence reference, see where a syllable or sentence is used, and are told
when its delete is refused because a content uses it.

**Acceptance Scenarios**:

1. **Given** a content whose sentence reference is outdated, **When** its form opens, **Then** "Outdated references"
   lists it as a sentence (the answer is read, not refused).
2. **Given** a content referencing a syllable, **When** the syllable's "Used by" is shown in the library, **Then** it
   names the app, and the usage list names the path "(the syllable)".
3. **Given** the same, **When** an editor deletes the syllable in the library, **Then** the referenced notice shows
   with the count and nothing is deleted.

### Edge Cases

- A schema mixing kinds: one picker lists every allowed kind's items, grouped in canonical order.
- A language with no syllables: the "Syllables" group is absent; a field allowing only syllables offers nothing.
- Loading syllables or sentences fails: the same note and Retry as when graphemes or words fail.
- An API answer naming a kind the client does not know is still refused by the decoders (unchanged rule).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The schema builder MUST offer `syllable` and `sentence` in a reference field's kinds, in the canonical
  order `grapheme, word, sound, syllable, sentence` (R-23).
- **FR-002**: The content form's reference picker MUST offer the content language's syllables and sentences for a field
  allowing them, grouped "Syllables" and "Sentences", labelled by text, writing `{ type, id }`, with a play button for
  one with a recording (R-24).
- **FR-003**: Syllables and sentences MUST be loaded only when the schema needs them, once per content language (R-24).
- **FR-004**: The client MUST read outdated references, usages and definitions carrying the new kinds, and show them
  with their names ("Syllable", "Sentence"; "the syllable", "the sentence") (R-12, R-24).
- **FR-005**: The mock API MUST follow the API's spec 114: compile `cms-syllable` and `cms-sentence` byte for byte as
  the API, resolve the two kinds, list their usages and refuse a referenced one's delete with 409 `REFERENCED`.
- **FR-006**: The four living documents MUST describe the new kinds (DEVSPEC, UISPEC, TESTSPEC, PRD).

### Key Entities

- **Reference kind**: one of `grapheme`, `word`, `sound`, `syllable`, `sentence`.
- **Syllable / sentence option**: a picker item `{ type, id, label: text, group, previewUrl }`.

## Success Criteria *(mandatory)*

- **SC-001**: An admin can allow syllables and sentences in a reference field, and an editor can pick one and save, in
  the builder and form they already use (US1, US2 scenarios pass).
- **SC-002**: Every screen that names a reference kind names the two new kinds in words.
- **SC-003**: Existing schemas compile byte for byte as before in the mock.
- **SC-004**: The full gates pass (lint, typecheck, tests with coverage ≥ 80%, build, size).

## Assumptions

- The API half (#134) is on the API's `develop`; it must be released before this change is (see Clarifications).
- The API's list routes `GET /api/syllables?language=` and `GET /api/sentences?language=` and the signed-in audio routes
  already exist and are already in the client (`api.syllables`, `api.sentences`).
- No new library, route or screen.

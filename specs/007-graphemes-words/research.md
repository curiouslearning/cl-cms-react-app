# Research: Graphemes and Words

Decisions taken while planning spec 007. Each names what was chosen, why, and what was rejected.

## R1. Where the chosen language lives

**Decision**: a new feature, `src/features/current-language/`, with a React context provider
(`CurrentLanguageProvider`), a hook (`useCurrentLanguage`), the header picker (`LanguageSelector`) and a hook that
returns a detail page to its list when the language changes (`useListOnLanguageChange`). The signed-in shell
(`SignedInShell`) mounts the provider around `AppLayout`; `AppLayout` renders the picker in its right-hand `Stack`.

**Why**: the choice is shared by the header (app layer) and two features (graphemes, words). Features may only import
another feature through its `index.ts` (Principle II), so the shared state needs its own feature. It is not `shared/`
code because it depends on the languages API and the app's storage policy, and it has exactly one job.
The shell is already lazy (spec 004, T038), so the picker adds nothing to the start-up bundle.

**Rejected**: putting it in `features/languages` (its index exports the Languages pages, which would then load with
the shell); a global state library (YAGNI, Principle VII); a URL parameter (the brief asks for "remembered per
browser").

## R2. Remembering the choice

**Decision**: `localStorage` key `cms.language`, read once when the languages load, written when the person picks a
language. Every access is in `try/catch` (private windows, blocked site data), like `mockSessionStore`. The default
(`en` if listed, else the first language) is computed by a pure function in `model/`, and is not written back, so a
person who never picked anything keeps following the default.

**Rejected**: `sessionStorage` (the brief says "per browser", which should survive closing the tab).

## R3. Returning to the list on a language change

**Decision**: the detail pages call `useListOnLanguageChange('/graphemes')` (or `/words`). It remembers the language
the page opened with and navigates to the list when it changes. The feature owning the page decides where "its list"
is; the header knows nothing about the sections.

**Rejected**: matching the current path in the header's picker (it would hard-code section routes in the shell).

## R4. Showing and playing files

**Decision**: the API exposes synchronous URL builders, like `content.iconUrl`: `graphemes.imageUrl`,
`graphemes.soundAudioUrl` and `words.audioUrl`. The HTTP client returns the contract's authenticated GET route
(`${baseUrl}/api/…/image`), which the browser loads with the session cookie. Each builder takes an optional `version`
that the client appends as `?v=<version>` so a replaced file is not served from the browser cache: the grapheme's and
the word's `updatedAt`, and for sounds (whose DTO has no `updatedAt`) a counter the page bumps after each upload.
The mock keeps uploaded files as `data:` URLs in its database and returns them.

Audio is played with `new Audio(url).play()` from a "Play" button (`src/shared/lib/media.ts`), so every sound row has a
compact, labelled control; a failure to play shows a toast.

**Rejected**: fetching the bytes into object URLs (more code and memory for no gain while the icon route works the same
way); `<audio controls>` per row (heavy, inconsistent across browsers, and harder to label per sound).

**Reported to the orchestrator**: the server must ignore the `v` query parameter (Express does by default), or send
`Cache-Control: no-cache` so the parameter isn't needed.

## R5. Upload answers the contract leaves open

The contract types `PUT /api/graphemes/:id/image` (→ `Grapheme`) but gives the two audio uploads only as "same
semantics as image". **Decision**: `graphemes.uploadImage` decodes the `Grapheme`; `graphemes.uploadSoundAudio` and
`words.uploadAudio` resolve to `void` (the body is not read) and the page reloads the grapheme or word. This works
whichever entity the server returns. **Reported to the orchestrator** so the contract can name the answers (`Sound` and
`Word` are the natural reading).

## R6. File checks before upload

**Decision**: a pure rule in `src/shared/lib/media.ts`: images `image/png`, `image/jpeg`, `image/webp`; audio
`audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/webm`; at most 5 MB (5 × 1024 × 1024 bytes). The file picker's
`accept` lists the same types. The mock enforces the same rules with 415 and 413, so the server-side messages are
exercised too. Browsers sometimes report WAV as `audio/x-wav` or `audio/wave`; the client accepts only the contract's
types, so such a file is refused with a message naming the accepted types (reported as a contract question).

## R7. A shared file control

**Decision**: `src/shared/ui/media-file.tsx` (`MediaFile`): for an image, a preview; for audio, a Play button; and for
editors "Upload"/"Replace" (a button that opens a hidden file input) and "Remove" (after a confirmation the caller
asks for). Two features use it (graphemes: image and sound audio; words: word audio), which meets Principle II's
"second consumer" rule for `shared/`.

## R8. The segment builder

**Decision**: pure functions in `src/features/words/model/segments.ts`:

- `soundOptions(graphemes)`: every sound of the language as `{ soundId, graphemeText, phonemeLabel }`, sorted by
  grapheme text then sound order;
- `autoFill(text, graphemes)`: greedy longest match, case-insensitive (`toLocaleLowerCase`), first sound of each
  grapheme, skipping graphemes without sounds; returns the segments and the unmatched characters;
- `spells(text, segments)`: whether the joined grapheme texts equal the text (case-insensitive);
- `preview(segments)`: grapheme texts joined by `·`;
- `move`, `insert`, `removeAt`: immutable list edits.

The UI shows the segments as an ordered list of chips, each with "Move earlier", "Move later" and "Remove" buttons
named after the chip ("Move c (/k/) earlier"). After a move, focus follows the moved chip's same button; after a
removal, focus goes to the next chip's remove button (or the "Add segment" control when none remain). Adding uses a
native select of all sound options plus an "Add segment" button.

**Rejected**: drag and drop (not required, and a new library or substantial code to make accessible).

## R9. Routes and lazy loading

**Decision**: two feature folders, `graphemes` and `words`, each lazy-loaded as a section like the others
(`sectionLoaders.ts`, `lazyPages.ts`), with prefetch targets `/graphemes` and `/words`. `/graphemes/new` and
`/words/new` sit behind `RequireRole requires="editor"`. Each page renders inside the existing section error boundary
and shows `LoadState` while its data loads.

## R10. Mock data and rules

**Decision**: new tables in `MockDb` (`graphemes`, `phonemes`, `sounds`, `words`) with records close to the contract's
tables (files as `{ dataUrl, type }`). A new module `src/shared/api/mock/lexicon.ts` implements `graphemes`,
`phonemes` and `words` with the contract's statuses: 400 (missing language, unknown language, phoneme or sound of
another language, empty text), 404, 409 (duplicates, in use), 413/415 for files, 403 for contributors' writes. The seed
adds a–z for English (phoneme label = the letter, IPA `null`, one sound each, no files) and the words cat, dog and map.
The mock's language delete also answers 409 when the language has graphemes, phonemes or words, as the contract
extends the server's guard.

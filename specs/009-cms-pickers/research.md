# Research: CMS Pickers in the Content Form

Decisions for spec 009. Each: Decision · Rationale · Alternatives considered.

## R1. How a field becomes a picker: override rjsf's `TextWidget`

- **Decision**: register one widget as rjsf's `TextWidget` (the default widget for `type: string` fields) in the
  shared form settings (`formSettings.ts`, used by the root form and by every collection item's form). It reads
  `schema['x-cms-source']`; with no known value, or when the field is read-only/disabled, it renders the theme's
  `BaseInputTemplate` exactly as rjsf's own `TextWidget` does, so every other string field is unchanged.
- **Rationale**: the annotation lives in the schema, not in a `uiSchema`, and the schema is the app's (we can't add
  `ui:widget`). rjsf resolves `$ref` keeping sibling keywords (`{ ...refSchema, ...localSchema }` in
  `resolveAllReferences`), so `PromptAudio`'s annotation next to its `$ref` reaches the widget.
- **Alternatives**: generating a `uiSchema` by walking the schema (must mirror rjsf's `$ref`/array/`anyOf` paths;
  fragile); a custom `StringField` (replaces more of rjsf than needed: enums, formats).

## R2. Options are loaded once per language and shared through context

- **Decision**: `CmsOptionsProvider` (in the lazy `editor/` chunk) wraps the Form tab. It walks the schema once to find
  which annotations are used (`sourcesUsedBy`), and only then loads `api.graphemes.list(lang)` (for `grapheme` or
  `audio`) and `api.words.list(lang)` (for `word` or `audio`) for the content language. Results are cached per language
  in a `Map` held by the provider (a failed load is dropped from the cache so Retry refetches); a response for a
  language that is no longer selected is ignored. It builds one immutable `CmsCatalog` per language and puts
  `{ status, catalog, retry }` in a React context.
- The catalog precomputes, lazily and once per combination of sources (`grapheme`, `word`, `grapheme+word`, `audio`,
  …), the option array and a `Map` from value to option. Every field with the same annotation gets the **same array
  object** and an O(1) lookup: nothing is fetched or built per field, and the MUI Autocomplete's options prop keeps its
  identity across renders.
- **Rationale**: FR-005, SC-002, SC-003; hundreds of stone fields may exist (only the opened puzzles' fields are
  mounted, spec 008 R19). Context crosses the memoised collection items without new props.
- **Measured (T006, jsdom, 600 levels, one level open with all 16 stones)**: typing 4 characters took 7.4 s with
  pickers vs 5.1 s with plain text fields; opening the level took the same (9.2 s vs 9.3 s). The extra cost is per
  mounted picker (MUI Autocomplete renders heavier than a text field) and scales with the opened level's fields, not
  with the document; nothing is fetched or built per field. The specs check one request per list, one catalog, and one
  options array per source set on a 150-level document with every stone open and on a 600-level one (spec 008's
  60 s limit).
- **Alternatives**: `useAsync` per widget (one request per field); module-level cache (outlives sign-out, leaks
  between tests and users); a global data-fetching library (constitution VII: not needed).

## R3. The picker: MUI `Autocomplete` with `freeSolo`

- **Decision**: `@mui/material/Autocomplete` (already a dependency; no new library) with `freeSolo`, options grouped
  by `groupBy`, a case-insensitive "contains" filter on the label only (T013: an audio value is a public link whose
  hex ids and path words matched almost any letter), `autoHighlight` off, and a controlled input whose text **is the field's value** (every keystroke writes it, as the plain text field did, so free text needs no
  Enter). Choosing an option writes its `value`. The input's label is rjsf's label (schema `title`); the description
  stays rjsf's help text, referenced by `aria-describedby` together with our hint.
- Group labels: grapheme/word fields "Graphemes" and "Words"; audio fields "Grapheme sounds" and "Words".
- The hint "Not in CMS" shows only when the value is non-empty, the options are ready, and the value is not an option.
  For an audio value that is an option, the line shows its label (`From CMS: a — /a/`), because the input shows the
  URL that is written.
- Groups are rendered as `li[role=presentation] > div[role=group][aria-labelledby=<header>]` around the options (MUI's
  default group markup fails axe's `aria-required-children`/`aria-required-parent`).
- **The list renders in place (`disablePortal`, T014, QA round 1)**: portalled to the end of `<body>` (MUI's default),
  the open list sat outside the page's landmarks and axe 4.12 flagged `region` on the real page. Checked in headless
  Edge on a mock build (1280×800 and 800×600; a list near the top of the page and one in the last puzzle of the last
  level, scrolled to the window's bottom): no ancestor clips it (the only overflow container is the popup's own
  paper), the popper flips above the field near the bottom, every sampled point of the list hits the list, and axe
  4.12 on the whole document reports no violations (with the portal: `region` only). The specs check the whole page
  with a list open and `region` enabled.
- **Rationale**: accessible combobox (ARIA 1.2 pattern) with keyboard support out of the box; MUI theme; free text.
- **Alternatives**: a `<datalist>` (no groups, inconsistent screen-reader support, no custom option content); a
  dialog picker (heavier, two steps).

## R4. `publicAudioUrl`: tolerated when absent (decoder), always sent by the mock

- **Decision**: `Sound.publicAudioUrl` and `Word.publicAudioUrl` are `string | null` in the types. The HTTP decoder
  reads a **missing** field as `null` and still refuses a present value that isn't a string or `null`. Word segments'
  sounds carry it the same way (they extend `Sound`). The mock always sends it (built like the content `publicUrl`:
  `<VITE_API_BASE_URL>/api/public/graphemes/:gid/sounds/:sid/audio` and `/api/public/words/:wid/audio`, resolved
  against the CMS origin; `null` without a recording).
- **Rationale**: the API adds the field in parallel (cl-cms-express-api spec 011). A required field would make every
  grapheme and word response fail to decode against an API without it, breaking the Graphemes and Words sections (spec
  007), not just the new pickers. Tolerating it costs nothing once the API sends it: the pickers simply offer no audio
  options until then. Strictness of the rest of the shape is unchanged. The contract says the field is always present;
  this is a deliberate, documented leniency, and the contract tests check the field is decoded when present.
- **Alternatives**: required (matches the contract literally, but couples the frontend's release to the API's);
  building the public URL in the frontend (the contract says the API builds it, like `publicUrl`).

## R5. Playing recordings

- **Decision**: each audio option carries a **preview URL**: the CMS's own audio address of that sound or word
  (`api.graphemes.soundAudioUrl` / `api.words.audioUrl`, versioned by the grapheme's or word's `updatedAt`). The field's
  "Play" button plays the current value's option preview URL when the value is a CMS option, otherwise the value itself
  (an absolute http(s) URL, e.g. the existing feedthemonster.curiouscontent.org links). Playback uses
  `shared/lib/media.playAudio`; a failure shows under the field ("Couldn't play the recording: …").
- In the open list, each audio option shows a play icon. It is **decorative to assistive technology**
  (`aria-hidden`, not focusable) because an ARIA `option` has presentational children and must not contain buttons
  (axe `nested-interactive`); clicking it plays the recording without choosing the option (`mousedown`/`click`
  stopped). Keyboard and screen-reader users preview through the field's "Play <label>" button after choosing (they
  can choose again freely).
- **Rationale**: the CMS address works in mock mode (data URLs) and with the real API (same bytes as the public link);
  the public link is what the game fetches and is shown as the value.
- **Alternatives**: play the public link everywhere (doesn't play in mock mode); a focusable button inside each option
  (invalid ARIA, axe violation).

## R6. Validators know `x-cms-source`

- **Decision**: both Ajv instances in `schemaTools.ts` (rjsf's validator via `customizeValidator`, and the strict
  browser check before sending) register `{ keyword: 'x-cms-source' }` (annotation, no validate function) next to
  `x-schema-version`.
- **Rationale**: the browser check runs Ajv 2020 in strict mode; an unknown keyword makes `compile` throw, which spec
  008 turns into "can't be checked in the browser" and **disables the Form tab**. rjsf's own Ajv is non-strict but is
  registered too for parity (contract §5: every validator registers it). `formSchema()` passes the keyword through
  untouched.

## R7. The test schema until FTM 2.1.0 ships (resolved by T012)

- **Decision**: `src/test/ftmSchemaWithSources.ts` derives, from the 2.0.0 fixture, a copy with exactly the
  contract's annotations (`stone.StoneText: "grapheme"`, `prompt.PromptText: ["grapheme","word"]`,
  `prompt.PromptAudio: "audio"`) and `x-schema-version` `2.1.0-test`. Tests use it; the mock seed is unchanged.
  When ftm-cms publishes 2.1.0 (commit and sha256 from the orchestrator), a follow-up task copies it into the seed
  fixture and the helper is removed or reduced to re-exporting the fixture.
- **Rationale**: the user allowed a local test schema; the seed must stay a byte-exact copy of a released schema.
- **Outcome (T012)**: ftm-cms released 2.1.0 (commit 702627c9, sha256 of the LF bytes f149c308…9946ce) with exactly
  these annotations. The seed fixture is now that byte-exact copy, and the helper re-exports it (plus `withoutSources`
  for comparisons).

## R8. Contributors and missing languages

- **Decision**: read-only forms render annotated fields with the plain `BaseInputTemplate` (disabled, as today) and
  the provider loads nothing when the editor is read-only. With no content language, the provider's status is
  `no-language`; pickers act as plain text without hints and the editor shows one note ("Choose the content language
  to pick graphemes, words and recordings from the CMS."). A load failure shows one note with Retry; no hints.
- **Rationale**: FR-007, scenarios 10, 11, 17; one note per form instead of per field.

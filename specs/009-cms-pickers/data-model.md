# Data Model: CMS Pickers in the Content Form

## API types (`src/shared/api/types.ts`)

| Type | Change |
| --- | --- |
| `Sound` | + `publicAudioUrl: string \| null`: absolute public link to the sound's recording; `null` without one (contract §5). Word segments' `SegmentSound` inherits it. |
| `Word` | + `publicAudioUrl: string \| null`, the same for the word's recording. |

Decoders (`src/shared/api/http/dto.ts`): `publicAudioUrl` absent → `null`; present → string or `null`, anything else
fails (research R4).

Mock (`src/shared/api/mock/lexicon.ts`): `publicAudioUrl` = `new URL('<apiBaseUrl>/api/public/graphemes/<gid>/sounds/<sid>/audio', origin)`
or `.../api/public/words/<wid>/audio` while the record has audio, else `null`.

## Picker model (`src/features/apps/model/cmsSources.ts`, pure TypeScript)

```ts
type CmsSource = 'grapheme' | 'word' | 'audio'

/** The known sources of a schema's `x-cms-source` (string or array), deduplicated, in the order grapheme, word, audio. */
function cmsSourcesOf(schema: unknown): readonly CmsSource[]

/** Every known source used anywhere in a schema (walks objects and arrays once; cycle-safe). */
function sourcesUsedBy(schema: unknown): ReadonlySet<CmsSource>

interface PickerOption {
  readonly value: string          // what is written: a text, or a public audio link
  readonly label: string          // what the list shows: "a", "cat", "a — /a/"
  readonly group: string          // "Graphemes" | "Words" | "Grapheme sounds"
  readonly previewUrl: string | null // audio options only: the CMS's own address of the recording (R5)
}

interface PreviewUrls {
  sound(graphemeId: string, soundId: string, version: string): string
  word(wordId: string, version: string): string
}

interface CmsCatalog {
  /** The same array for the same sources, built once (R2). */
  options(sources: readonly CmsSource[]): readonly PickerOption[]
  /** The option whose value is `value`, if any. */
  find(sources: readonly CmsSource[], value: string): PickerOption | undefined
}

function buildCatalog(graphemes: readonly Grapheme[], words: readonly Word[], urls: PreviewUrls): CmsCatalog

/** Case-insensitive "contains" on the label only (an audio value is a link; QA round 1, T013). */
function matchOptions(options: readonly PickerOption[], text: string): readonly PickerOption[]
```

Option rules:

- `grapheme`: one per grapheme, `value = label = text`, group "Graphemes", sorted as the API sorts (by text).
- `word`: one per word, `value = label = text`, group "Words".
- `audio`: one per sound with `publicAudioUrl` (label `<grapheme text> — <phoneme label>`, group "Grapheme sounds"),
  then one per word with `publicAudioUrl` (label = word text, group "Words").
- Several sources: the groups in source order (grapheme, word, audio); a value present in two groups appears twice,
  `find` returns the first.

## Options state (`src/features/apps/editor/cmsOptions.tsx`, context)

```ts
type CmsOptionsState =
  | { readonly status: 'off' }                 // read-only, or the schema uses no annotation
  | { readonly status: 'no-language' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly catalog: CmsCatalog }
  | { readonly status: 'error'; readonly message: string; readonly retry: () => void }
```

The widget shows hints only in `ready`. `DocumentEditor` gains a `langCode: string` prop (`''` = none chosen), passed
by `ContentFormPage` from its language select.

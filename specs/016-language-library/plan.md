# Implementation Plan: Language library (front end)

**Branch**: `016-language-library` (from `015-ux-visual-design`) | **Date**: 2026-11-06 | **Spec**: [spec.md](spec.md)

**Jira**: [CLT-121](https://curiouslearning.atlassian.net/browse/CLT-121)

**Input**: [spec.md](spec.md), [research.md](research.md), the backend contract
`cl-cms-express-api/specs/019-language-library/contracts/language-library-contract.md` and spec 015's plan (the shared
components this page composes).

## Summary

One `/library` page (`src/features/library/`) with tabs per asset type, a filter bar, a selectable table and a detail
panel, replacing the Graphemes and Words pages (redirects, nav item swap). It reuses the existing grapheme and word
forms, the sounds section and the shared media, confirm, dialog and usage pieces. The API client gains the library,
syllables and sentences contract plus word `gloss` and `tags`; the mock implements all of it over fixtures so the page
is built and tested before the backend ships. No new dependency.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, Vite, Node 22.23.3 in Docker (no host Node).

**Primary Dependencies**: existing MUI (`Tabs`, `Dialog`), `react-router` (`useSearchParams`),
no additions.

**Storage**: N/A (URL state only).

**Testing**: Jest + RTL + `user-event` + `jest-axe`, colocated specs; the mock API (`createMockApi`) for page specs; the
HTTP client against a fake `fetch` with `src/test/contractFixtures.ts`-style fixtures.

**Target Platform**: browsers, desktop and phone widths.

**Performance Goals**: initial JS at most 150 kB gzip (`npm run size`); `/library` is its own lazy chunk (the graphemes
and words features it imports are inside it); keep the previous rows on screen while a page or filter loads.

**Constraints**: WCAG 2.2 AA; no hex literals outside `theme.ts`; per-component MUI and icon imports; `shared/` imports
nothing upward; features import each other only through `index.ts`; `AGENTS.md` §3 conventions.

**Scale/Scope**: about 45 new and 25 changed files; 21 tasks.

## Constitution Check

| Principle | Status |
| --- | --- |
| I Strict types | OK. `AssetType`, tab ids and tones are unions handled with `never` checks; decoders narrow `unknown`; no casts. |
| II Feature-driven | OK. `src/features/library/` owns the page; it imports `@/features/graphemes`, `@/features/words`, `@/features/current-language`, `@/features/auth` through their `index.ts` only (those indexes export the pieces it reuses). Shared pieces from 015 stay in `shared/ui`. |
| III Colocated tests | OK. One `*.spec.ts(x)` per file, red first in each task. |
| IV Green build | OK. `npm run verify` before every commit; the size gate watched at T008 (the new lazy chunk) and T019 (cut-over). |
| V MUI + one theme | OK. Only theme tokens (`selectedRow`, status tones, `mono`) from 015; no hex literals. |
| VI Accessibility | OK. MUI Tabs (WAI-ARIA), named landmarks, live region, labelled controls, jest-axe per tab and dialog, focus management on dialogs, delete and snapshot. |
| VII Simplicity and performance | OK. URL as the only state store (no state library); no memoisation; lazy chunk; debounce is one `setTimeout` in a hook. |
| VIII Spec-driven | OK. Spec, plan, research and tasks committed before the first task. |
| IX Dependencies | None added. |

## Dependencies (AGENTS.md §2)

None. (`Pagination`/`TablePagination` are not used; Previous/Next buttons and a label are enough and keep the DOM small.)

## Project Structure

```text
specs/016-language-library/
├── spec.md  plan.md  research.md  tasks.md   # test-plan.md at delivery (T021)

src/shared/api/
├── types.ts                     # + AssetType, LibraryAsset*, SoundView, SegmentView, AssetUsedBy, LibrarySummary,
│                                #   LibrarySnapshot*, Syllable*, Sentence*; Word + gloss/tags (T002)
├── CmsApi.ts                    # + library: LibraryApi, syllables: SyllablesApi, sentences: SentencesApi (T003, T004)
├── http/
│   ├── dto.ts                   # word gains gloss/tags (T002); syllable, sentence decoders (T003)
│   ├── libraryDto.ts (+spec)    # asset, detail, summary, snapshot decoders (T005)
│   ├── library.ts (+spec)       # httpLibrary(transport, baseUrl) (T005)
│   ├── syllables.ts (+spec)     # httpSyllables (T003)
│   ├── sentences.ts (+spec)     # httpSentences (T003)
│   ├── words.ts                 # gloss/tags in create/update (T002)
│   └── createHttpApi.ts         # wires the three; member count comment (T003-T005)
└── mock/
    ├── db.ts                    # + syllables, sentences, snapshots; word records gain gloss/tags (T002-T004)
    ├── lexicon.ts               # words gain gloss/tags (T002); syllables/sentences in library.ts
    ├── phrases.ts (+spec)       # mockSyllables, mockSentences (T003)
    ├── library.ts (+spec)       # mockLibrary: registry derivation, summary, assets, detail, snapshots (T004)
    ├── seed.ts / fixtures       # sw fixtures: syllables, sentences, glosses, tags, usages, one snapshot (T002-T004)
    └── createMockApi.ts         # wires the three (T003, T004)

src/features/library/
├── index.ts                     # exports LibraryPage only
├── model/
│   ├── libraryParams.ts (+spec) # URL <-> view state (tab, audio, usedBy, q, page, asset); pure (T006)
│   ├── assetTypes.ts (+spec)    # ASSET_TABS (id, label, type, noun), type labels, empty-state copy (T006)
│   └── useAudioPlayback.ts (+spec) # one-at-a-time play/pause, error, duration (T007)
├── components/
│   ├── LibraryPage.tsx (+spec)  # header, tabs, summary, wiring of the parts (T008, T020)
│   ├── LibraryHeader.tsx        # PageHeader with eyebrow/description/actions (T008)
│   ├── AssetFilterBar.tsx (+spec) # audio, used by, search, live-region summary (T009)
│   ├── AssetTable.tsx (+spec)   # rows, selection, play buttons, paging, empty/error (T010)
│   ├── PlayButton.tsx (+spec)   # accessible play/pause with the item text in its name (T007)
│   ├── AssetDetail.tsx (+spec)  # sections column; 404 and retry states (T011)
│   ├── AssetAudio.tsx (+spec)   # player (T011); upload/replace/remove (T016)
│   ├── AssetSounds.tsx          # grapheme and phoneme sound lists (T011)
│   ├── AssetUsedBy.tsx (+spec)  # app -> content -> references (T011)
│   ├── AssetActions.tsx (+spec) # Edit, delete with the referenced notice (T015, T017)
│   ├── PhonemeForm.tsx, SyllableForm.tsx, SentenceForm.tsx (+specs) # (T013)
│   ├── AssetDialog.tsx (+spec)  # shared dialog shell for create and edit (T014, T015)
│   ├── AddAssetDialog.tsx (+spec) # per-type create + optional audio (T014)
│   ├── EditAssetDialog.tsx (+spec) # per-type edit (T015)
│   └── SnapshotAction.tsx (+spec) # button + status (T018)

src/features/graphemes/ and src/features/words/
├── index.ts                     # export GraphemeForm, GraphemeImage, SoundsSection / WordForm, SegmentBuilder types (T012)
├── components/GraphemeForm.tsx, WordForm.tsx   # callbacks (onCreated, onDeleted, onClose) instead of navigate/Link;
│                                               # allowDelete; word gloss + tags (T012)
├── components/GraphemeListPage.tsx, GraphemeDetailPage.tsx, WordListPage.tsx, WordDetailPage.tsx,
│   WordAudio.tsx (+specs)       # removed (T019); their cases ported (T012, T019)
└── model/graphemeRules.ts, wordRules.ts        # path helpers removed when unused (T019)

src/app/
├── pages/sectionLoaders.ts, lazyPages.ts       # loadLibrary / LibraryPage (T008); Graphemes/Words loaders removed (T019)
├── pages/LibraryRedirect.tsx (+spec)           # /graphemes|/words (+ /new, /:id) -> /library?... (T019)
├── routes.tsx (+spec)                          # /library route (T008); redirects replace the old routes (T019)
├── a11y.spec.tsx, shell.spec.tsx               # /library per tab, dialogs (T020)
src/features/auth/model/permissions.ts (+spec)  # Library item replaces Graphemes and Words (T019)
src/build/prefetchManifest.ts                   # '/library' target replaces '/graphemes', '/words' (T019)
src/shared/ui/usage-list.tsx                    # export contentHref(appId, contentId, schemaRevision?) (T011)
```

## Design

### URL state (`libraryParams.ts`, pure)

```ts
export type AssetTabId = 'letters' | 'phonemes' | 'syllables' | 'words' | 'sentences'
export interface LibraryView {
  readonly tab: AssetTabId                 // default 'letters'
  readonly audio: 'any' | 'missing' | 'linked'
  readonly usedBy: 'any' | 'none' | string // an app id
  readonly q: string                       // <= 100 chars
  readonly page: number                    // >= 1
  readonly asset: string | null
}
export function parseView(params: URLSearchParams): LibraryView        // unknown values -> defaults
export function writeView(view: LibraryView): URLSearchParams            // defaults omitted, stable key order
export function withTab(view: LibraryView, tab: AssetTabId): LibraryView // clears the rest
export function typeOf(tab: AssetTabId): AssetType
```

`LibraryPage` reads `useSearchParams()`, derives the view, and writes with `setSearchParams(..., { replace })`.

### API client (types, in `types.ts`)

Exactly the contract's shapes: `AssetType`, `LibraryAssetSummary` (with `pronunciation`; `audioUrl` is absolute after decoding),
`LibraryAssetDetail` (discriminated `detail` on `type`), `SoundView`, `SegmentView`, `AssetUsedBy`, `LibrarySummary`,
`LibrarySnapshot`, `SnapshotItem`, `LibrarySnapshotDetail`, `CreatedSnapshot` (`LibrarySnapshotDetail & { unchanged: boolean }`), `Syllable` (text and audio only, no segments), `Sentence`, their `…Input`/`…Patch`, `Page<T> =
{ items, total, limit, offset }`; `Word` gains `gloss: string | null`, `tags: readonly string[]`.

```ts
export interface LibraryQuery {
  readonly language: string
  readonly type: AssetType
  readonly q?: string
  readonly tag?: string                       // contract field; the UI does not send it (R9)
  readonly audio?: 'missing' | 'linked'
  readonly usedBy?: 'any' | 'none' | string
  readonly sort?: 'text' | 'updatedAt'        // contract field; the UI does not send it (R9)
  readonly limit?: number
  readonly offset?: number
}
export interface LibraryApi {
  summary(language: string): Promise<LibrarySummary>
  assets(query: LibraryQuery): Promise<Page<LibraryAssetSummary>>
  asset(id: string): Promise<LibraryAssetDetail>                 // 404 -> ApiError status 404
  usages(id: string): Promise<Usage[]>
  createSnapshot(languageCode: string): Promise<CreatedSnapshot>        // unchanged: true when nothing changed
  latestSnapshot(language: string): Promise<LibrarySnapshotDetail>   // 404 when none
  snapshot(id: string): Promise<LibrarySnapshotDetail>
  snapshots(language: string, page?: { limit?: number; offset?: number }): Promise<Page<LibrarySnapshot>>
}
export interface SyllablesApi {   // SentencesApi is the same with Sentence types; Sentence has gloss
  list(languageCode: string): Promise<Syllable[]>
  get(id: string): Promise<Syllable>
  create(input: SyllableInput): Promise<Syllable>
  update(id: string, patch: SyllablePatch): Promise<Syllable>
  remove(id: string): Promise<void>                // 409 REFERENCED
  usages(id: string): Promise<Usage[]>
  uploadAudio(id: string, file: File): Promise<Syllable>
  removeAudio(id: string): Promise<void>
  audioUrl(id: string, version?: string): string
}
```

HTTP mapping is one line per contract row (`transport.request` with `decode` decoders; `fileForm` and `versioned` reused
from `graphemes.ts`); `createSnapshot` sends `{ languageCode }`. The decoders accept every contract field and drop
unknown ones; `gloss` and `tags` use `withDefault`. Mock behaviour: the registry is derived from the mock's graphemes,
phonemes, words, syllables and sentences on every read (equivalent to the contract's reconcile); keys are
`<lang>.<type>.<slug>`; audio state per the contract rules; `usedBy` from the existing `usagesOf`; snapshots keep a
digest of the derived items and answer the latest with `unchanged: true` when equal (a new one with `false`); `assets` answers
400 for a `usedBy` that is not an existing app; `pronunciation` is the word's segments' IPA (label if none) joined by spaces,
a phoneme's IPA, else null; writes honour the editor role (403 for contributors), text uniqueness (409), `REFERENCED` on
delete, and a plain 409 on deleting a phoneme a sound uses. Writes are visible to the next read (the contract's
transactional freshness), so the UI needs no extra reload step beyond refreshing its own `refresh` counters.

### Page composition

`LibraryPage` = `PageHeader` (eyebrow `LanguageSelector`, title, description, actions `AddAssetButton` +
`SnapshotAction` for editors) → MUI `Tabs` (labels "Letters & sounds 30" as text + a count span) → one `tabpanel`
(`aria-labelledby` = the tab id) holding `FilterBar` → `ListDetailLayout` (`list` = `SectionCard padding="compact"` with
`AssetTable` and the pager; `aside` = `AssetDetail`). Data: `useAsync` for the summary (deps language), the list (deps
language, type, q, audio, usedBy, page, and a `refresh` counter) and the detail (deps asset id and a `refresh`
counter); the table keeps the previous rows while the next result loads (a small `useKeptPrevious` inside
`AssetTable`).

`AssetTable` rows: `TableRow` with the first cell a `button` (`aria-current="true"` when selected) whose label is the
text (bold) over the secondary line "gloss · /pronunciation/"; the row background from `palette.selectedRow` when selected; the play button
(`PlayButton`, name "Play <text>") and `StatusChip` in the Audio cell; "N apps" / "Not used yet".

`AssetDetail` sections (each its own component, in order): header (type · key, text, gloss and pronunciation, tags) →
`AssetAudio` (word, syllable, sentence) or `AssetSounds` (grapheme, phoneme) → `AssetUsedBy` → `AssetActions`
(editors). A future section is one more element in this column.

Reuse:

| Need | Reused piece | Change |
| --- | --- | --- |
| Letter create/edit | `GraphemeForm`, `GraphemeImage`, `SoundsSection` | callbacks instead of navigation; `allowDelete`; exported from the feature index (T012) |
| Word create/edit | `WordForm`, `SegmentBuilder` | same, plus gloss and tags fields (T012) |
| Phoneme, syllable, sentence forms | none existed | new small forms following `GraphemeForm`'s pattern (T013) |
| Dialog shell | `shared/ui/dialog` | none |
| Confirm, toast, referenced notice | `confirm-context`, `toast-context`, `ReferencedNotice` | none |
| Audio file checks | `checkFile`, `acceptFor` in `shared/lib/media` | none |
| Content links | `contentHref` in `usage-list.tsx` | generalised to take ids (T011) |
| Language picker, current language | `LanguageSelector`, `RequireLanguage`, `useCurrentLanguage` | none |

### Routing and navigation changes

- `routes.tsx`: add `{ path: 'library', element: <LibraryPage /> }` (T008). At cut-over (T019) the `graphemes` and `words`
  route groups become redirects: `index` and `new` → `<Navigate to="/library?tab=letters|words" replace />`; `:id` →
  `<LibraryRedirect tab="letters|words" />` (reads `useParams().id`, navigates to
  `/library?tab=…&asset=<id>`, replace). No role guard on redirects.
- `sectionLoaders.ts` / `lazyPages.ts`: add `loadLibrary` and `LibraryPage` (T008); remove `loadGraphemes`, `loadWords`,
  the four old page exports and their imports in `routes.tsx` (T019).
- `permissions.ts`: remove the Graphemes and Words items, add `{ label: 'Library', path: '/library', group:
  'language-library' }` after Languages (T019). `prefetchManifest.ts`: `/library` replaces `/graphemes` and `/words`.
- Breadcrumb (015): "Language library / Library", and the `h1` is "Language library": the one explicit exception to 015's
  FR-027 (spec D9, FR-044). 015's `src/app/navLabels.spec.tsx` (nav = crumb = `h1`) is amended in T019 to list `/library` as
  the named exception. 015's renamed labels ("Letters & sounds", "Game library", "Users", …) apply to everything else.

### Testing approach

Red first in every task. Page specs run `LibraryPage` through `renderApp`-style helpers against `createMockApi` with the
fixture language; component specs use small fakes. HTTP specs use the fake `fetch` pattern of the existing
`graphemes.spec.ts` with fixtures copied from the contract. jest-axe: `LibraryPage.spec.tsx` one test per tab (with
rows and a selection), each dialog, the detail per type. Live-region and focus assertions use `getByRole('status')`
and `toHaveFocus`. The ported cases from the removed pages are listed in T012 and T019.

## Complexity Tracking

| Deviation | Why | Simpler alternative rejected |
| --- | --- | --- |
| A library-specific `AssetAudio` rather than `MediaFile` | The panel needs duration and one-at-a-time play; `MediaFile` couples its Play button to its upload buttons and `SoundsSection` depends on its present shape | Extending `MediaFile` with a duration slot would add props to a component used by two other features for one consumer |
| Temporary `NotImplementedError` stubs in the HTTP client between T004 and T005 | Keeps `npm run verify` green at every commit while the interface lands before its second implementation | One very large task that adds the interface, the mock and the client together |

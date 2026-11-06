# Research: Language library (front end)

**Jira**: [CLT-121](https://curiouslearning.atlassian.net/browse/CLT-121) · Sources: the ticket brief, the mockup
`AssetRepo.dc.html` (visual reference only), the backend contract
`cl-cms-express-api/specs/019-language-library/contracts/language-library-contract.md`, spec 015 (`plan.md`,
`research.md`) and the current code (`src/features/graphemes`, `src/features/words`, `src/shared/api`).

## R1. One page, URL as the state

**Decision**: `/library` with `tab`, `audio`, `usedBy`, `q`, `page` and `asset` in the query string, parsed by a pure
`parseView` that falls back to defaults on unknown values.
**Why**: the ticket and F4/F5 put filters, paging and selection in the URL; links reopen the same view, Back works, and
no state library is needed (Constitution VII). `q` and `page` replace the history entry (typing and paging are not
navigation); the tab and the selection push one.
**Alternatives**: component state (loses links); a context store (extra moving part).

## R2. Reusing the former forms

**Decision**: keep `GraphemeForm`, `GraphemeImage`, `SoundsSection`, `AddSoundForm`, `WordForm` and `SegmentBuilder`
(with their specs); change only how they are hosted: they stop navigating (`navigate('/graphemes')`, `detailPath`,
"Back to …" links) and take callbacks (`onCreated`, `onDeleted`, `onClose`) plus `allowDelete`. Remove the four page
components and `WordAudio` (replaced by the panel's audio section). Export the reused pieces from each feature's
`index.ts`.
**Why**: F1 says reuse, not rewrite; the forms hold the validation, busy and 409 handling the tests already cover. The
library imports them through the feature indexes (Constitution II).
**Risk**: the removed pages' specs hold behaviour cases (create then navigate, language change, not-found); each that
still makes sense moves to the form or library spec (listed in T012 and T019). `useListOnLanguageChange` becomes unused
by these pages and is kept for any other user (grep at T019).
**Alternatives**: wrapping the old pages in iframes or routes inside the panel (focus and layout problems); rewriting
(forbidden by F1).

## R3. Audio: playback and replacement

**Decision**: rows get a `PlayButton` backed by `useAudioPlayback`, one `Audio` instance at a time (starting another
stops it); the panel's `AssetAudio` renders a native `<audio preload="metadata">` without `controls`, driven by a
play/pause button, with the duration from `loadedmetadata` in the `mono` variant; no waveform (F6). Uploads use `PUT
…/audio` through the existing `uploadAudio` methods and `checkFile`/`acceptFor`.
**Why**: the audio URLs are authenticated paths (contract §8); the browser sends the session cookie on same-origin
`<audio>` requests, as `MediaFile` already relies on. The accessible name carries the item text ("Play kitabu") so a
screen-reader list of buttons is meaningful (F8). A custom button over a native element keeps the mockup's look and a
real, labelled control.
**Alternatives**: `<audio controls>` (inconsistent per browser, name not item-specific); extending `MediaFile`
(Complexity Tracking in `plan.md`).
**Letters and phonemes**: the contract gives them `audioUrl: null`; their audio lives on sounds, so rows have no play
button (D4) and the panel plays each sound; editing sound audio is `SoundsSection` inside the Edit dialog.

## R4. Filters and "Showing X of N"

**Decision**: audio: omit the param for "any"; usedBy: omit for "any", `none`, or the app id from `api.apps.list()`;
search: 300 ms debounce, `maxLength=100`; "Showing X of N" = rows on the page of the matches (the response's `items.length`
of `total`). A polite `role="status"` wraps only that sentence and snapshot, and its text changes only when a result set
arrives.
**Why**: the mockup's "Showing 8 of 742" is rows shown of the matches; announcing per keystroke is noisy, so the
announcement follows data, not input. The contract's `total` ignores paging, so the page's own row count is the "X".

## R5. Snapshots

**Decision**: `createSnapshot` returns the snapshot with the contract's `unchanged: boolean` (contract revision
`517948f`); the UI shows "created" or "No changes since <id>" from that flag. The summary reloads after either so the
bar shows the latest id. The mock keeps a digest per language and sets the flag the same way.
**Why**: the flag is explicit; the earlier plan to compare ids with `latestSnapshotId` is dropped (it existed only because
`Transport.request` hides the HTTP status).

## R6. Chunking and the size gate

**Decision**: `LibraryPage` is a new lazy section (`loadLibrary`), the only importer of `@/features/library`; the
graphemes and words features are imported by the library chunk, so their own section loaders go away at cut-over. The
`/library` prefetch target replaces `/graphemes` and `/words`.
**Why**: Constitution VII and `startup.spec.ts`; the chunk graph must stay free of cycles and of static imports of lazy
chunks, which `npm run size` checks (T008 and T019 run it explicitly).

## R7. Accessibility choices

- Tabs: MUI `Tabs` + `Tab` (roving tabindex, arrow keys, Home/End); automatic activation; `tabpanel` labelled by its tab.
  The count is plain text inside the tab so its name is "Words 512".
- Rows: a table row is not focusable (the existing `TableRow` note); selection is a real `button` in the first cell with
  `aria-current="true"`; `aria-selected` is not valid on a row of a plain table, so it is not used. The row click is a
  convenience on top.
- The aside is a named complementary landmark (015's `ListDetailLayout`, name "Asset detail"); selecting does not move
  focus (it would steal it from the list); delete and "Show where" move it explicitly.
- Dialogs: the shared `Dialog` (focus trap and return); validation errors are linked with `aria-describedby` as the
  existing forms do.
- Status chips carry text; the play button swaps its name, and `aria-pressed` is not used (the name changes instead).
- jest-axe per tab, per dialog and for the detail of each type.

## R8. Roles

`canEdit(role)` (admin and user) gates every write control, as on the former pages; contributors get the note
"Contributors have read-only access to the library." The server also answers 403 for them (contract §2 preface); a 403
from an editor's own action (an expired role) shows the server's message like any failure.

## R9. Deliberately not built (contract has it, the UI does not)

- **Tag filter and sort** (`tag`, `sort`): not in the mockup or the brief. The client types and the mock support them, so
  adding a control later is UI-only.
- **Syllable segments**: the revised contract has none (composition dropped until asked); a syllable is text plus audio.
- **`/usages` endpoint**: the detail already carries `usedBy`; `library.usages(id)` exists in the client for parity.
- **Snapshot detail and list**: in the client and mock (contract parity, review/audit tickets will need them), unused by
  this UI.

## R10. Contract notes (for `express-api-dev`)

The contract was revised (`cl-cms-express-api` commit `517948f`) after the first version of this spec. Resolved:

- **G1** row second line: the summary now has `pronunciation`; rows show "gloss · /pronunciation/".
- **G2** audio: `audioUrl` is a stable relative path authenticated by the session cookie. The test environment serves the
  app and API on one host (Caddy on one VM), so `<audio src={audioUrl}>` works; no blob or credentialed fetch. The HTTP
  client makes it absolute against the API base and appends a version query. If a later environment splits the hosts
  across sites, a Lax cookie is not sent on `<audio src>`; that would need the contract's `fetch` + blob fallback, not
  built now.
- **G4** freshness: writes and their library bookkeeping are one transaction, so the next read is current. The earlier
  "reload the summary first" workaround is not needed; the UI still reloads the summary after a write only to refresh
  the tab counts.
- **G5** snapshot status: `unchanged: boolean` on the POST answer (R5).
- **G6** syllable segments: removed from the contract.
- **G8** phoneme delete: `409` while a sound uses it; the page shows the server's message.
- **G9** unknown `usedBy` app: `400 VALIDATION_ERROR` on `usedBy`; the page shows it with "Clear filters" (D11).

Still noted:

- **G3** `soundsWithAudio`/`soundsTotal` are only on graphemes (the chip is binary elsewhere).
- **G7** `references[].type` is a `string` in the contract; the client decodes it as a string and renders unknown kinds as
  the raw text (the app's `ReferenceKind` is `'grapheme' | 'word' | 'sound'`).

No open request to the backend remains.

## R11. Delivery caveat handling

Until the backend tasks land, `usedBy`/`usedByApps` are `[]` and `latestSnapshotId` is `null`. The UI renders these as
"Not used yet" and "no snapshot yet"; no code path treats them as errors. The mock is NOT limited by the caveat (it
returns real usages and a snapshot) so the features can be tested; a
contract-fixture spec per client method guards the real shapes. The default dev mode uses the mock, so nothing needs the
server to be built.

## R12. Decisions recorded from the ticket and brief

F1 to F8 and D1 to D11 (`spec.md`, Clarifications). Ticket acceptance criteria not mapped to a requirement are listed
under Out of scope in `spec.md` with their reason.

## R13. Labels (015 research R9)

015's rename table makes the nav label, the breadcrumb's last crumb and the page `h1` one name per section (its FR-027).
This spec replaces the two items "Letters & sounds" (`/graphemes`) and "Words" (`/words`) by "Library" in the "Language
library" group. The page `h1` is "Language library" (the mockup's title), and the breadcrumb is the group and the item,
"Language library / Library". So the three differ for this one route, by decision: the group label already says "Language
library", and "Library" alone is the shorter sidebar item. The exception is named in spec FR-044 and in 015's
`navLabels.spec.tsx`, amended in T019. Tabs are the mockup's: "Letters & sounds", "Phonemes", "Syllables", "Words",
"Sentences".

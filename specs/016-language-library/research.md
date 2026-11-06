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

**Decision**: `createSnapshot` returns the detail; the UI compares the returned id with the summary's
`latestSnapshotId` to tell "created" from "no changes" (`POST` answers `201` new or `200` the unchanged latest). After
either, the summary reloads. The mock keeps a digest per language and behaves the same.
**Why**: `Transport.request` returns the decoded body only, not the status; the id comparison needs no transport change
and is deterministic (a new snapshot always has a new id). **Gap noted** in R10 (G5) in case the backend prefers an
explicit flag.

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
- **Syllable segments editing**: contract §4 says `segments` ships in backend phase T013 and is absent from the request
  and `[]` in responses until then, with no capability flag to detect it. The panel renders segments when present; the
  form is text only for now.
- **`/usages` endpoint**: the detail already carries `usedBy`; `library.usages(id)` exists in the client for parity.
- **Snapshot detail and list**: in the client and mock (contract parity, review/audit tickets will need them), unused by
  this UI.

## R10. Contract gaps and mismatches (for `express-api-dev`)

- **G1 - row "gloss · /segments/"**: `LibraryAssetSummary` has no pronunciation or segments, so the mockup's second line
  under the text can show only the gloss in the list; segments and IPA come from the detail (one request per selected
  row). Recommend adding to the summary a short `pronunciation: string | null` (the segments' phoneme labels joined, or
  the IPA for a phoneme). The front end adds the field to the row when it ships (one line).
- **G2 - `audioUrl` is a relative path** (`/api/words/{id}/audio`); the client prefixes the configured API origin and
  appends a version query. Confirm the path is stable and that same-origin cookies are sent for the CMS origin in every
  environment (as the existing `MediaFile` playback already assumes).
- **G3 - `soundsWithAudio`/`soundsTotal` are only on graphemes**; phonemes have no equivalent. Fine for the UI (the chip
  is binary); noted so nobody expects a count on phoneme rows.
- **G4 - registry freshness**: only `GET /summary` is documented as reconciling missing registry rows. After a create
  through `/api/graphemes|phonemes|words` the page reloads the summary first; please confirm `GET /assets` and
  `/assets/{id}` also see new rows without a prior summary call (or that creates register immediately).
- **G5 - snapshot status**: `POST` answers `201` (new) or `200` (unchanged latest) with the same body. The client cannot
  see the status (`Transport.request`), so it compares ids (R5). Optional: add `unchanged: boolean` to the body.
- **G6 - no capability flag for syllable `segments`** (R9). Optional: expose it in `GET /summary` (`features`) or ship
  segments with the rest of the syllable API.
- **G7 - decoding of `references[].type`**: the contract says `string`; the app's `ReferenceKind` is
  `'grapheme' | 'word' | 'sound'`. The client decodes it as a string for the library (new kinds, such as syllable or
  sentence references, will arrive with the game-schema work) and renders unknown kinds as the raw text.
- **G8 - phoneme delete**: the contract lists no phoneme delete outcome for the library; the existing `DELETE
  /api/phonemes/{id}` answers a plain 409 while a sound uses it. The page shows its message. Confirm it also refuses
  while syllables or content reference it, once those exist.
- **G9 - `usedBy` filter values**: `any|none|<uuid>`; the client sends `none` or the app id and omits `any`. An unknown
  app id (an app deleted while the URL is shared) should be a `400` or an empty list; the client shows whichever it gets.

## R11. Delivery caveat handling

Until the backend tasks land, `usedBy`/`usedByApps` are `[]`, `latestSnapshotId` is `null` and `segments` is `[]`. The UI
renders these as "Not used yet", "no snapshot yet" and no segments line; no code path treats them as errors. The mock
is NOT limited by the caveat (it returns real usages, a snapshot and segments) so the features can be tested; a
contract-fixture spec per client method guards the real shapes. The default dev mode uses the mock, so nothing needs the
server to be built.

## R12. Decisions recorded from the ticket and brief

F1 to F8 and D1 to D8 (`spec.md`, Clarifications). Ticket acceptance criteria not mapped to a requirement are listed
under Out of scope in `spec.md` with their reason.

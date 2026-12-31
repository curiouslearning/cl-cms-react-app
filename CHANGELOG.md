# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **One "Games" number on Languages** ([spec](specs/045-remove-old-model/spec.md), Git Issue #45, part 1): the Languages
  table has one "Games" column in place of "In production" and "In development", and "Delete" is off when that number is
  not zero. The API removes the old publishing model's routes in the same release and is released first.
- **Small fixes from the 30 December release review** (Git Issue #200): closing "Upload a recording" asks before it
  discards a recording made there and not uploaded; a library item's edit dialog does not close while it saves; the audit
  log's entry detail shows the email of a person the entry names in a "Person" fact (needs the API's part, released first).

### Added

- **Play a game before publishing** ([spec](specs/057-library-preview/spec.md), Git Issue #57, F11, the library half): every
  game on a language's Apps tab has "Play draft". It opens the game in the preview dialog with the letters, words and
  recordings as they are now, changes that are not published included. The dialog says it is a draft that also
  plays what is not yet reviewed; nothing in it reaches the apps, and it ends after 30 minutes. Playing gameplay data
  that is still being edited comes later. Needs the API's part, which is released first.
- **Where a content version came from** ([spec](specs/058-build-provenance/spec.md), Git Issue #58, F21): a version's
  number on Content versions opens its page. It shows who uploaded the ZIP (user id and role, no name or email), when and
  its checksum, and, per language, what the newest Publish that sent it was made from: the library snapshot, how many
  items were in each review state, and each item's recordings and audio fingerprint as they were then. The snapshot has a
  read-only page of its own. Long lists of items come 50 to a page. A language that
  has snapshots, which a Publish takes, can only be retired, and the reason it can't be deleted says so. Older uploads and
  publishes read "Not recorded". Needs the API's part, which is released
  first.
- **Review assignments** ([spec](specs/062-review-assignments/spec.md), Git Issue #62, F17): a new page in "Language
  library" where an editor asks an admin or editor to check a range of a language's letters, syllables, words or
  sentences by a date: the text, the recordings, or both. That person goes through them one by one and answers "Yes",
  "Problem" or "I can't check this", with a comment for the last two; "Yes" shows in the library as Native reviewed and
  "Problem" as Problem found. The list opens on the reader's own work, with what is overdue first, and shows how far each
  one is. Editors change the title, the due date and the reviewer, or cancel. No emails are sent. Needs the API's part,
  which is released first. **Off for everyone** ([spec](specs/196-review-assignments-gate/spec.md)) until the server's
  `REVIEWERS_ENABLED` is switched on: until then the menu has no such item and its addresses are not found.
- **Review assignments: finish an item later, and check again what changed**
  ([spec](specs/197-review-assignments-slice2/spec.md), Git Issue #62, F17): "Save and next" saves what is answered of an item
  and leaves the rest for another day ("Part done"); "New assignment" can take only what changed since its review, and such
  an item says so; an assignment that is done can no longer be cancelled. Needs the API's part, which is released first.
- **Items still to be created on the recording worklist** ([spec](specs/191-worklist-placeholders/spec.md), Git Issue #41,
  F5): the list starts with what the games ask for and the library does not have, such as "Up to 7 words tagged “ftm”",
  marked "To be created", with the games. Editors press "Add" to create the item without leaving the page; it is then listed to
  be recorded. A line is worked out from the games' requirements: nothing is stored or published. Needs the API's part,
  which is released first.
- **Record in the browser** ([spec](specs/175-worklist-recording/spec.md), Git Issue #41, F5): the recording worklist's
  upload dialog records with the microphone, as well as taking a file. Editors press "Record", then "Stop", listen, record again if it is not
  good, and upload it with an optional note. It stops by itself near 5 MB, and the dialog says why when the browser has
  no microphone, refuses it or cannot record. Recordings are saved as the browser makes them (WebM or Ogg), which older
  iPhones and iPads may not play. The deployed site now lets its own pages, and no other site's, ask for the microphone.
- **Recording worklist** ([spec](specs/041-recording-worklist/spec.md), Git Issue #41, F5): the library links to a page
  that lists a language's letters, syllables, words and sentences that still need a recording, what a game needs first,
  and names the games. Staff narrow it by kind and by game. Editors upload a recording, with an optional note, straight
  from the row, and the item leaves the list; a letter stays until each of its sounds is recorded. The page also shows
  what each game switched on in the language still needs, with how many items the library does not have yet; a game whose
  requirements are met needs no recording.
  Needs the API's part, which is released first.
- **Review status in the library** ([spec](specs/040-asset-review-status/spec.md), Git Issue #40, F20): every letter,
  sound, syllable, word and sentence says whether it is Not reviewed, AI checked, Native reviewed or Problem found, on its row and in
  its panel, and the list filters by it, or by what changed since its review. Editors set the state or leave a comment ("Problem found" needs one), and the
  history says what was said, when, and for editors by whom. Each recording has its own state and history; a new one
  starts at Not reviewed. An item whose text, meaning, picture, sounds or pronunciation changed after its review says so, on its
  row and its recordings too, and a review of an item that changed while its panel was open is not saved: the form asks to reload it and keeps what was typed. Information only: it does not change what an app
  requires or what Publish ships. Needs the API's part, which is released first.
- **Groups for pilots and studies** ([spec](specs/065-group-access/spec.md), Git Issue #65, F15, slice 1): "Groups" under
  Release lists the groups, each with a permanent code, and says which languages get their own manifest and that every
  other language gets the normal content. Editors make a group, give it a study, pilot or other manifest, take it away,
  close the group when the study ends and reopen it. **Groups don't reach phones yet**, and every state of the page says
  so. A manifest a group lists can't be deleted: the Manifests page names the groups. The audit log names changes of
  groups. Needs the API's part, which is released first.
- **Every recording is kept** ([spec](specs/039-audio-managed-asset/spec.md), Git Issue #39, F3): a letter's, word's,
  syllable's or sentence's panel in the library has "Recordings", which lists every recording the apps were ever served,
  newest first, to play and compare: its number, its note, who uploaded it (editors see that) and when, with the one
  served now marked "Served to the apps". Uploading or replacing a recording takes an optional note, on the panel and on
  a letter's sounds, and an AI client's draft shows the note it came with. Removing audio or deleting an item says that
  recordings are kept, and a language that has recordings cannot be deleted. Needs the API's part, which is released first.
- **Audit log for admins** ([spec](specs/171-audit-log-screen/spec.md), Git Issue #171, F14): "Audit log" under Advanced
  lists every change made in the CMS, newest first: what was done, to which kind of record, by whom, when and with what
  outcome. Admins narrow it by person (deactivated people included), kind of record and days, and open an entry to see
  how the change was made, which records it touched, and for a Publish or rollback its revision, languages and
  manifests. The filters are in the address, so a view can be shared; a link to one
  entry can stop finding it once newer entries have moved it to a later page. The page only reads; the log keeps no values from
  before or after a change, except a person's access (next entry). Needs the API's part, which is released first.
- **Who was given what access, in the audit log** ([spec](specs/178-audit-access-panel/spec.md), Git Issue #178, F14 and
  F18): the entry of a change to a person says in words whether they were added, removed, or given another role or other
  languages, with the role and languages before and after. Entries from before the API's part show as they did.
- **Outside reviewers** ([spec](specs/061-reviewer-roles/spec.md), Git Issue #61, F18): an admin can add a reviewer on
  Users, as an asset reviewer or a game reviewer, and pick the languages they cover. A reviewer signs in to one read-only
  page, Review, with its own bar and no menu: an asset reviewer looks at and listens to the letters, words, syllables and
  sentences of their languages, a game reviewer sees their published games. The two levels show only where the server's
  `REVIEWERS_ENABLED` is on (off by default), so until then staff see no change. Moving someone between staff and reviewer
  asks first. Assignments, checklists and comments come later (#62). Needs
  the API's part, which is released first.
- **Choose the item for another language's version** ([spec](specs/170-version-panel-fixes/spec.md), Git Issue #170,
  F7): on a document's page, "Another language's version" gives each letter, sound, word, syllable or sentence that
  several items of the other language could match a list to choose from. Once each has a choice and nothing is missing,
  "Create draft" makes the draft with them; before, only the API could choose.
- **Another language's version of a gameplay document** ([spec](specs/055-language-version-from-library/spec.md), Git
  Issue #55, F7): on a document's page, editors pick a language and check what that language's library has for the
  document's letters, sounds, words, syllables and sentences. The page lists what is missing, by type, so it can be
  added to the library, and every pairing it made ("cat → paka") so each can be checked; an item that several items of
  the other language could match is listed as needing a choice and is never filled by itself. When nothing is missing,
  "Create draft" makes the other language's version as a draft and opens it for review with its pairings, saying first
  when it replaces a draft already waiting for review. A draft names truthfully who wrote it and how: with an AI
  client's token, or generated from another language's version by a person. Needs the API's part, which is released
  first.
- **AI pictures and recordings wait for review** ([spec](specs/083-tokens-and-publish-rest/spec.md), Git Issue #83):
  when an AI client (an MCP tool or a token) sends a letter picture or a recording of a sound, word, syllable or
  sentence, it now waits as a draft that the apps are not served. The library's item panel shows it under "Waiting for
  review", in words, with the file to look at or play and who sent it; an editor accepts it, which makes it the item's
  file, or discards it after a confirmation. The sample data holds one, on the word "map". Signed in, only editors and
  admins upload ZIPs now: contributors keep the slug cards on "Upload content", with a note, and upload tokens (game
  developers' among them) still upload through the API. Needs the API's part, which is
  released first.

- **AI drafts of gameplay documents** ([spec](specs/120-ai-prefill-draft/spec.md), Git Issue #120, F9): when an AI
  client (an MCP tool or a token) changes a gameplay document, the change now waits as a draft that the app is not
  served. The document's page says a draft is waiting, who wrote it and when, and opens it read only under "Draft, not
  live"; an editor accepts it, which makes it the live version, or discards it after a confirmation. The app's contents
  table marks documents with a draft, and the version history names each draft's status. A document an AI client
  creates is listed as proposed until an editor accepts it; if someone has since given another document its name, the
  page says so and asks to discard the proposal. Needs the API's part, which is released first.

- **Schema proposed by an uploaded game** ([spec](specs/119-schema-from-upload/spec.md), Git Issue #119, F9): after
  an engine upload, a note says what became of a `content-schema.json` in the ZIP: kept as a proposed schema for the
  linked app, the same as a saved revision, not kept because no app is linked, or not used and why. On an app's schema
  builder, admins see the proposal (version, uploader, date), open it in the builder like an import, save it as a
  version (which then dismisses it), or dismiss it. No upload saves a schema version. Works with the API's part.

- **The Apps tab is a view of the language manifest** ([spec](specs/124-apps-tab-manifest-view/spec.md), Git Issue
  #124, F12): a language's Apps tab says which manifest it shows ("These apps are the language manifest, version
  <n>, <state>.") and links it on the Manifests page. While that manifest is in QA the tab has no controls and says
  why. Every change still saves at once and changes the language manifest only; an app removed and added back comes
  back at the end with its default title, and Reset (on, default title, same place) shows only for an app that is off
  or has an edited title. The mock API's Apps tab now writes the mock's language manifest, as the API's does.
  Released together with the API's part.

- **Manifest states** ([spec](specs/122-manifest-states/spec.md), Git Issue #122, F13): each manifest on the
  Manifests page shows whether it is in Development, QA or Production, in the list and in its header. Editors can
  promote a manifest from Development to QA and move it back, each after a confirmation that says what happens; a
  refusal says why, and the asset check refusal lists the games that fail. A manifest in QA can't be changed, and the
  page says so; Production stays editable. A language manifest's note says what the next Publish does with it, and the
  Publish preview names a language left out because its language manifest is in Development. Released together with
  the API's part.

- **Manifests in two panels** ([spec](specs/116-manifests-page/spec.md), Git Issue #116, F12): the Manifests page
  now shows the list on the left, grouped "Language manifests" and "Other manifests", and the chosen manifest on the
  right; `/manifests/<id>` links, Back and narrow screens (one panel at a time) keep working. Editors can create a
  study, pilot or other manifest of a language, rename and describe a manifest, delete one that is not a language's
  own, and switch each game on or off, give it its own title and move it up or down. A new card "Language library
  assets delivered" counts the language's library items by type and says what the manifest's games are short of. A
  change made on an older copy is refused and the manifest is read again, as before. Contributors read only. Not yet:
  manifest states and promote (Git Issue #122), a download size for a new device (the API gives none).

- **Manifests** ([spec](specs/123-manifests-page/spec.md), Git Issue #123, F12): a new "Manifests" item in the
  Release group, above Publish, for every role. `/manifests` lists every manifest (language, purpose, version, how
  many games ship, last change) and no longer redirects to Languages; `/manifests/<id>` shows one: its games in order
  with the version each part pins, "Newer version available", whether each game ships and why not, its asset check,
  and how many games' checks are short with a link to the language's assets. Editors can move a pin to another
  uploaded version (after a confirmation), add a game the language has, and remove a game; a change made on an older
  copy of the manifest is refused, and the page reads it again. Contributors read only. On Content versions,
  deleting a version a manifest pins now says which manifests pin it. Needs the API's manifests (Git Issue #121).

- **Game schemas: syllable and sentence references** ([spec](specs/114-reference-kinds/spec.md), Git Issue #114,
  F9): in the schema builder a reference field can now point at syllables and sentences of the language library, as
  well as graphemes, words and sounds ("Can point at" lists all five). In the content form such a field offers the
  content language's syllables and sentences in their own groups, by text, with Play for a recorded one; outdated
  references and "Used by" lists name them, and a syllable or sentence a content uses can no longer be deleted. Needs
  the API's half of #114 (released first).

- **Users: who is active and who is deactivated** ([spec](specs/117-users-status/spec.md), Git Issue #117): the Users
  page lists every user, deactivated ones included, in one list now called "All users". A new Status column says
  "Active" or "Deactivated" in words (with the time of the deactivation, when known), and a deactivated row offers
  "Reactivate", which asks for confirmation and brings back the same account with the role and note it had ("Added
  by" becomes the admin who reactivated). Deactivating no longer hides the user. After either change focus returns to
  the row's button, nothing more can be sent until the list has reloaded, and a row another admin already changed
  refreshes instead of failing again. Reads
  `GET /api/users?status=all` (the API's half of #117); an API without it still shows the active users.

- **Home: what needs attention** ([spec](specs/111-home-page/spec.md), Git Issue #111): a new page at `/`, first in
  the menu for every role, where the CMS now starts (`/` used to open Languages). In one read it shows four counts
  (languages by status, library items missing audio, UI text not yet approved, apps that can't be published), a
  "Needs attention" list (changes waiting to be published, each app that can't be published and why, library checks
  that are short or couldn't run, languages with UI text missing or out of date), each with a link to the page that
  fixes it, a Publish card (what is live, a publish under way, what a publish now would do) and a language readiness
  table. Read only. A part the server couldn't read is said in words, never left blank.

- **Light and dark switch** ([spec](specs/112-design-system/spec.md), Git Issue #112): an "Appearance" select in the
  top bar of every signed-in page, with "Match the system" (the default), "Light" and "Dark". A choice applies at
  once and is remembered on the device; a remembered choice applies from the first paint.
- **The design system's fonts** ([spec](specs/112-design-system/spec.md), Git Issue #112): Fira Sans for text, Jost
  for headings and JetBrains Mono for ids, served by the app itself, so no font host is contacted.
- Dependencies: `@fontsource/jost`, `@fontsource/fira-sans` and `@fontsource/jetbrains-mono` 5.3.1, pinned exactly.
  They carry font files and their CSS only (OFL-1.1 fonts, no JavaScript), imported in `src/main.tsx`; a browser
  downloads only the weights and scripts a page uses. Font files are never inlined into the start-up stylesheet
  (`build.assetsInlineLimit`; `npm run size` fails a build that inlines one), which is 1.74 kB gzip with every
  `@font-face` rule (33.86 kB raw and 15.08 kB gzip while six small subsets were inlined). Justified in the spec's plan.

- **Check any language against a game's requirements** ([spec](specs/075-requirements-screens/spec.md), Git Issue
  #75): on the activity library, a game's or a book's details have "Check a language". Any role picks any language
  offered in the app's pickers, also one with no versions of the game yet (for example a new language being
  prepared), and sees per rule what the game (and the book) needs from that language's library and what is missing.
  A tier whose language has no app shows the same check. Read only. Following "Check <language>" moves focus to the
  language's heading, as a pick in the tree does, and Language assets points to it.
- **Tests for the requirements screens** ([spec](specs/075-requirements-screens/spec.md), Git Issue #75): Requirement
  versions has its own spec (versions, rules, activation, roles, the waiting ZIP version, accessibility), every
  requirements call of the HTTP client is tested, and the app-wide accessibility check now opens Requirement versions
  for each role, the requirements editor for an admin and a language's check with no versions; the editor's dry run is
  tested.
- **An app's engine** ([spec](specs/053-engine-schema-link/spec.md), Git Issue #53, web part): the Game library list
  has an "Engine" column, and an app's page has an "Engine" card saying which engine's gameplay data schema the app
  holds. Admins link the app to an uploaded engine there, move it to another engine or unlink it (both ask first); an
  engine another app holds is marked with that app and cannot be picked, and if another admin took it meanwhile the
  card names that app with a link to it. Needs the API's spec 040 (`engineSlug` on `/api/apps`); an older API reads as
  not linked.
- **Activity library page** ([spec](specs/046-activity-library/spec.md), Git Issue #46, F6): a new page, **Games ›
  Activity library** (`/activity-library`), for everyone signed in. A tree shows every engine with its kind, a book
  player's books and each game's or book's language tiers, with version counts and what isn't set up yet. Picking a
  node (kept in the address) shows, read only: an engine's settings, versions (newest marked "Next Publish") and the
  requirements list in force; a book's versions and its own list; a language tier's versions, its app (state, whether
  the next Publish ships it, its problems) and the library check per rule with the failing items. Changes stay on
  Content versions, the language's app list and the requirements screens.
  `CmsApi.activityLibrary` reads the API's `/api/activity-library` routes; the mock answers them.
- **Test gates and checks** ([spec](specs/076-web-test-gates/spec.md), Git Issue #76): `npm run verify` runs the tests
  with coverage and fails below 80% on statements, branches, functions or lines, the API's floor (test helpers are not
  counted). The HTTP client's contract fixtures are checked against a committed snapshot of the API contract's schemas
  (v0.4.0), refreshed with `node scripts/contract/refresh-schemas.mjs --api <path>`. The architecture check now also
  holds `shared/` away from `features/` and `app/`, and `model/` away from React; three hooks moved to `components/`.
  Visible focus is checked on the Language library, UI text, Game library and Upload content pages, and the Upload
  content page has its own spec. Spec 025's hand-run checks were run on the mock.
- **UI text page** ([spec](specs/043-ui-text/spec.md), Git Issue #43): a new page, **Language library › UI text**
  (`/ui-text`), for the parent app's own words. On English, editors import the app's English file (`en.json`): a
  preview shows what it adds and changes, and strings the file lacks are kept. On any other language, each English
  string shows beside its translation and its state (Missing, Draft, Out of date, Approved), with a filter by state.
  Editors translate (placeholders and spaces kept), edit, delete and add recordings; a new or reworded translation is
  a draft until an editor approves it, and a translation whose English changed is out of date until it is approved as
  is or reworded. The **Audit** tab counts each language's strings by state, and a count opens those strings. Anyone
  signed in downloads a language's file for the app (`<code>.json`), with the English wherever a translation is not
  approved. `CmsApi.uiTexts` calls the API's `/api/ui-texts` routes; the mock follows the API's rules. Needs the API
  of the same issue: library snapshots now hold UI text.
- **Language page with an Apps tab** ([spec](specs/024-language-apps/spec.md), CLT-214): a language's name in the
  Languages list opens its page (`/languages/:code`) with two tabs. **Apps** lists every app that has a lang pack in the
  language: its icon, title (default or edited), engine and book, the pack versions that will go live, its state
  (Visible, Off, Not published) and its problems in plain words (for example "Missing game runtime: upload the … engine
  ZIP"), then a "Removed" section. Editors turn apps off and on (an off app stays in place, greyed), remove them after
  a confirm and re-add them, edit a title inline (empty restores the default), Reset an app, and reorder with Move up /
  Move down or by dragging a row (the browser's own drag and drop, no new library); each reorder is saved in one call
  and announced. Every change shows at once and is undone with the error if its save fails. Notices say when no app is
  visible or the language is draft or retired; a language without lang packs links to Upload; the tab says changes go
  live only after Publish, with a link. Contributors see a read-only list. **Details** shows the language and, for
  editors, links to its edit form. `CmsApi.languageApps` (`list`, `setState`, `setTitle`, `setOrder`, `reset`) calls the
  API's CLT-213 routes under `/api/languages/:code/apps`; the mock follows the API's rules.
- **Content versions for Manifest v2** ([spec](specs/023-inventory-v2/spec.md), CLT-215): the page no longer shows a
  development/production badge or promote/demote; the newest version of each pack slot (the one the next Publish uses)
  is marked "goes live on next Publish". Each engine has a **Can be played offline** switch next to its orientation
  (editors; contributors see a tag), saved through `CmsApi.content.setCacheable` (`PATCH /api/engines/{slug}`). Each
  version has **Delete this version** (editors) with a confirmation; when the live revision uses it, a second dialog
  explains and offers "Delete anyway", and the toast says to publish again (`CmsApi.content.deleteVersion`,
  `DELETE /api/content-items/{id}[?force=true]`). `Engine.cacheable` is decoded (default `true`).
- **Manifests hidden** (CLT-215): the Manifests menu entry is gone and `/manifests*` links land on the languages list;
  the Users page drops "Auto-add manifest"; upload toasts say "uploaded (vN). It goes live on the next Publish."
  instead of naming the development channel. The hidden pages and promote/demote code stay until CLT-221 deletes them.

- **Language assets** ([spec](specs/020-language-assets/spec.md), CLT-130): a new page (Content versions → Asset
  requirements → Language assets, `/inventory/requirements/language-assets`) shows, for the picked language (the
  header's by default), whether Publish ships it, its estimated download (how many assets, their known size, how many
  sizes are unknown, and what isn't counted), each published app's check against its requirements list (its status,
  its rules and the failing items, named by key) and every language-library asset the language uses, with its size.
  `CmsApi.requirements.languageAssets(language)` reads `GET /api/languages/{code}/assets`; the mock answers an empty
  set. The Asset requirements page links to it, keeping the picked language.

- **Language status** ([spec](specs/017-language-status/spec.md), CLT-122): languages are **In setup**, **Active** or
  **Retired**. The Languages page shows each language's status, script, and counts of letters, phonemes, words and
  sentences; chips ("All", then one per status) filter the list; each row offers Edit, the status moves the API allows
  (named by the API, for example "Activate", "Retire", "Reactivate"; "Retire" asks first), "Seed from template" while in
  setup, and Delete. The add/edit form gains **Script** (Latin, Bengali, Arabic) and **Direction** (LTR, RTL), and, on
  create, "Seed asset lists from the English template".
- **Retired languages are hidden from every language picker** (header picker, manifests, upload, app contents) through one
  shared selector; a stored current language that is retired falls back to English, then the first available one.
- **State machine config**: `CmsApi.stateMachines.get(path)` and a generic `useStateMachine(path)` hook read a model's
  state config (`GET /api/languages/_states`: labels, pickable states, transitions with confirmation text), cached for the
  session; no status label or transition rule lives in the UI. `CmsApi.languages` gains `list({ status })`,
  `setStatus` and `seedFromTemplate`; the mock mirrors the API (state machine, typed `INVALID_TRANSITION` 409, seeding,
  strict request bodies, retired languages refused for new language manifests).

- **Language library** ([spec](specs/016-language-library/spec.md), CLT-121): a new **Library** page (`/library`) for one
  language's letters and sounds, phonemes, syllables, words and sentences, as tabs with counts. A filter bar narrows by
  audio state, by the app that uses an item and by text, and says "Showing X of N · snapshot <id>"; the table shows each
  item with its gloss and pronunciation, an audio chip, a play button and how many apps use it, 50 to a page. Selecting
  an item opens a panel with its audio player, its sounds or segments, and where it is used (apps, contents,
  references). The tab, filters, page and selection are in the URL, so a link reopens the same view. Editors add
  items ("Add or upload", with an optional audio file), edit them, upload, replace or remove audio, delete them (with the
  "used by N contents" notice and "Show where"), and take a snapshot of the language's library; contributors see it
  read-only.
- **Syllables and sentences**: new content types in `CmsApi` (`syllables`, `sentences`: list, get, create, update,
  remove, usages, audio) with HTTP clients and mocks; **words** gain a **gloss** and **tags** (word form fields).
- **Right-to-left and mixed-script content in the library** (spec 016, T024): item text, glosses, tags and letters render in
  an isolated `<bdi dir="auto" lang>` with the item's language (also in delete and remove confirmations), pronunciations and
  IPA are separate left-to-right elements tagged `und-fonipa`, the form fields and the search box take the language and
  direction, content has a line height of at least 1.5, and the sans font stack gains the installed fonts Noto Sans and Noto
  Sans Arabic (nothing is downloaded).
- **Library client**: `CmsApi.library` (summary, assets, asset, usages, snapshots) with its HTTP client and a mock that
  derives the registry from the mock data, following the backend contract
  (`cl-cms-express-api/specs/019-language-library`).
- **New UX and visual design** ([spec](specs/015-ux-visual-design/spec.md), CLT-151): the signed-in shell has a dark
  sidebar with the brand block, labelled groups (Language library, Games, Release and a collapsible Advanced), icons,
  the current-page highlight and, at the bottom, the signed-in person's card with Sign out. A white top bar shows a
  breadcrumb and the language picker. Below the `md` breakpoint the sidebar is a drawer opened from a menu button
  ("Open navigation"); a "Skip to content" link comes first. The delivery banner keeps its place and takes the status tones.
- **Design tokens**: `src/app/theme.ts` carries the mockup's palette (page, paper, outline, control border, row divider,
  selected row, `info`, the six status tones, the dark sidebar), the type scale, radii and a `mono` typography variant,
  in light and dark, with the contrast of every pair tested. Inputs and selects use a darker control border
  (`#8C8A84`, 3:1) than the mockup's, and the sidebar's focus ring is the accent colour, to meet WCAG 2.2 AA.
- **Shared building blocks** in `src/shared/ui`: `StatusChip`, `SectionCard`, `FilterBar`, `ListDetailLayout`, and
  `PageHeader` with `eyebrow`, `description` and `actions` (the old `children` still work).
- **Schema builder** ([spec](specs/013-schema-builder/spec.md), contract
  [v5.1](specs/013-schema-builder/contracts/schema-builder-contract.md)): the CMS now owns each app's content schema.
  Admins design it under **Edit schema** as a tree of fields (text, whole number, number, yes/no, choice list,
  object, map, list, one of several types, named definitions and strict references), with every option (required,
  defaults, bounds, lengths, item counts, patterns, titles, descriptions, keys with spaces). Fields move with
  keyboard buttons (up, down, indent, outdent) and focus stays on the moved field. The server checks the schema as
  you edit: its errors and warnings appear on the fields and in a list, including the depth warnings (stronger for
  lists of objects inside lists of objects) and the refusal beyond 8 levels. A live preview shows the content form
  editors will get.
- **Schema versions**: every save is a numbered, immutable version. The version field is pre-filled with the
  server's suggestion (major, minor or patch from the changes since the latest version), with the breaking and
  additive changes listed. Saving handles a taken version, a version not greater than the latest, another admin's
  save (keep your edits or load theirs) and an understated bump. A saved version is **not active** until an admin
  activates it on its page, which lists the contents that still miss a version for it; an older version can be
  activated again (switch back), and the versions page shows the activation history.
- **Import**: a JSON Schema can be imported into the builder from a file or fetched once from the app URL, with the
  import's notes; an app whose stored schema can't become a version says so and offers the import.
- **Content versions**: each content keeps one document per schema version. The content page has a schema-version
  switcher, edits the shown version with that version's own form, creates a version for another schema version from
  a copy the server checks (its problems shown on the fields), and lists the version history. A rename creates no
  version. The app receives the version for the active schema version.
- **Strict references** in the content form: a field the schema marks with `x-cms-ref` is one picker over the
  content language's graphemes, words and sounds (`c — /k/`, playable), with no free text. Refused references are
  explained on their fields.
- **Flags and re-resolve**: contents show "Schema outdated", "References outdated", "Edited by the previous
  release" and when they are not published (Launch is then disabled, with the reason). The content page lists the
  outdated references and editors re-resolve them, one content at a time.
- **Where used**: grapheme and word pages list the content versions that use the item (a grapheme's sounds
  included); a delete refused because contents use it says how many and shows where.
- **Apps without a schema** (contract v5.1): an app the API registered with only a name and URL says it has no
  schema yet; admins get **Build the first version** and **Import a JSON Schema**, and a content saved to it is
  refused with an explanation until it has a first version.
- The in-browser mock implements the whole contract (v5.1: checks, compiler, import, versions, activation, content
  versions, references, usages, apps without a schema) and seeds an "FTM references preview" app and a "Word Garden
  (legacy)" app to try it.
- **Web image** ([spec](specs/012-web-image/spec.md); [docs/deploy.md](docs/deploy.md), "The web image"): a `Dockerfile` that
  builds the SPA in the same-origin `http` mode (`BUILD_MODE`, default `cms-test`) and serves it with Caddy as a
  non-root user on port 8080. It's for the self-contained test VM, behind its edge proxy. It keeps the Firebase Hosting
  setup's behaviour: `index.html` for app routes, immutable caching for existing hashed assets, a 404 for missing ones,
  `no-cache` elsewhere, the same security headers, `/healthz`, and no `/api` (the edge sends it to the API). No
  runtime settings or secrets. Base images, both pinned by digest: `node:22.23.3-alpine` (build) and
  `caddy:2.11.7-alpine` (runtime, Apache-2.0).
- **GitHub Actions CI/CD for the test VM** ([spec](specs/014-env-pipeline/spec.md), [deploy guide](docs/deploy.md);
  the model: cl-cms-infra-tofu `docs/ENV-PIPELINE.md`): pull requests into `main` run the required checks `verify`,
  `ci-scripts`, `workflows` (actionlint, zizmor) and `image` (the web image build). A merge to `main` builds the web
  image once, pushes `web:<commit>` with a keyless Google login, and opens a pull request on cl-cms-infra-tofu that pins
  it for the test VM; merging that deploys it, with migrations, a smoke test and automatic rollback. Dev and prod are
  placeholders. The Firebase Hosting deploys and the release-please/`develop` flow of spec 011 are removed, and
  CircleCI is retired: `.circleci/config.yml`, `firebase.json` and its test `src/app/hosting.spec.ts` are deleted
  (the web image's tests now pin its security headers and CI's Node version directly). Third-party actions are pinned to commit SHAs and kept current by Dependabot.
  `src/app/workflows.spec.ts` checks the workflows' structure in the gates (who may log in to Google, the triggers,
  Environments, permissions and the dev placeholder) with a small YAML reader for tests; no dependency is added.

- **Google sign-in through Firebase** ([spec](specs/010-firebase-auth/spec.md), contract
  [session-contract.md](specs/010-firebase-auth/contracts/session-contract.md)): when the CMS API reports the
  `firebase` provider, the sign-in screen offers **Sign in with Google**. Google's account chooser opens in a popup
  (always asking which account), and the CMS hands the ID token to the API, which sets the usual session cookie. The
  person then continues to the page they asked for. The same build works with mock auth, a dedicated Firebase project
  or a common Firebase project with a tenant: the API decides and sends the Firebase web settings, so there is no
  rebuild and no new `VITE_*` setting ([env.README.md](env.README.md) §4). Each failure says what happened and what to
  do: an account that isn't allowed (with its email, and to ask a CMS admin to add it under Users), a token the server
  refused, the server temporarily unable to check sign-ins (503), the Google window closed or blocked, or a network
  failure. Each one can be retried. Signing out also ends the Google sign-in, so the next person picks their own
  account and starts on the home page (D-1 stays fixed). The Firebase code is a separate 26 kB gzip download, fetched
  only for a Firebase server's sign-in (and hinted while that page shows). Start-up JS is unchanged at about 136 kB of
  150 kB. Firebase keeps its sign-in in memory only, and the app never stores or logs the Google ID token.
- **Google sign-in in the in-browser mock**: `cmsMock.setProvider('firebase')` (remembered for the tab) switches the
  mock to Google sign-in with a fake account chooser. `cmsMock.nextGoogleSignIn(...)` picks the account or a failure.
- Dependencies: `@firebase/app` 0.16.2 and `@firebase/auth` 1.13.6, pinned exactly and loaded lazily. These are the
  modular SDK packages that `firebase` 12.19.0 ships. The umbrella `firebase` package was not used: it also installs
  Firestore, whose gRPC dependency has high-severity advisories (`npm audit` is clean with the two packages)
  ([research R1](specs/010-firebase-auth/research.md)).

- **CMS pickers in the content Form** ([spec](specs/009-cms-pickers/spec.md), contract
  [v3 §5](specs/009-cms-pickers/contracts/app-management-contract.md)): fields the app's schema marks with
  `x-cms-source` let editors pick from the CMS instead of typing. A stone's letter offers the content language's
  graphemes; a prompt's text offers its graphemes and words in two groups; a prompt's recording offers every grapheme
  sound and word that has a recording, writes its public audio link, and can be played (each option in the list, and
  the chosen one with **Play**). Any other text is still accepted and marked "Not in CMS", which never blocks saving.
  Picking a value never fills another field. The lists load once per language and follow the content's language;
  contributors see plain values. The editor's lazy chunk grows by about 11 kB gzip (MUI Autocomplete); nothing at
  start-up. No new dependency.
- **App management** ([spec](specs/008-app-management/spec.md), contract
  [v2](specs/008-app-management/contracts/app-management-contract.md)): a new **Apps** section for the games the CMS
  manages (Feed The Monster to start with).
  - **Apps**: every app with its URL, schema version, number of contents and last update. Admins register an app by
    name and URL; on save the API loads its content schema from `<app URL>/content-schema.json` (the form shows that
    address), or the admin uploads the schema file and sees its `x-schema-version` before saving. Editing can load the
    schema again, upload a new one or keep it. An app's page shows where its schema comes from and when it was
    loaded, the schema itself (with Download), **Reload schema** for admins, and Delete (refused while it has contents).
  - **Contents**: one JSON document per app and language, listed with a language filter kept in the address
    (`?lang=`) and an "Outdated" badge when a content was validated against an older schema. Editors write a content
    in a **Form** generated from the app's schema (labels and help from the schema, lists that can be added to,
    reordered, removed from and collapsed) or as **JSON** (typed, pasted or loaded from a file). New contents start
    from the schema's defaults. The document is checked against the schema in the browser before it is sent, and
    problems (the browser's or the server's) are listed as `path: message` and shown on their fields. A full FTM
    language document (about 150 levels) stays responsive: levels open one at a time, each its own small form.
  - **Launch** opens the app in a new tab with the content's `publicUrl` (from the API) in `?content=`, keeping the
    app URL's other parameters and hash.
  - Both API modes support it: the mock (Feed The Monster with its content schema 2.0.0 and "English – starter
    levels") and the HTTP client for contract v2 (cl-cms-express-api spec 010).
- Dependencies for the content Form, loaded only with the content editor (about 163 kB gzip, nothing at start-up):
  react-jsonschema-form 6.11 (`@rjsf/core`, `@rjsf/mui`, `@rjsf/utils`, `@rjsf/validator-ajv8`) and `ajv` 8.20
  (JSON Schema draft 2020-12). Justified in [plan.md](specs/008-app-management/plan.md#dependencies-principle-ix-contract-v2).
- **Graphemes and Words** ([spec](specs/007-graphemes-words/spec.md)): a **language picker** in the header (upper
  right) sets the language the CMS works in. It is remembered in this browser and defaults to English, else the first
  language. Two new sections use it:
  - **Graphemes**: the language's graphemes with their sounds, image and audio state. Editors create, rename,
    annotate and delete graphemes (a grapheme a word uses can't be deleted), add an image, and give each grapheme its
    sounds: an existing phoneme of the language or a new one typed in place (label, optional IPA), each with its own
    audio to upload, play, replace or remove.
  - **Words**: the language's words with a `c·a·t` preview. Editors build a word from the language's grapheme
    sounds as an ordered row of chips ("c (/k/)"), reorder and remove them with buttons that work from the keyboard,
    let "Auto-fill from text" propose them, and see a note when the segments don't spell the word. Words have audio
    too.
  - Picking another language on a grapheme or word page returns to that section's list. Contributors see everything
    read-only and can play audio. Images: PNG, JPEG or WebP; audio: MP3, WAV, OGG or WebM (including WAV files
    labelled `audio/x-wav`, `audio/wave` or `audio/vnd.wave`, WebM files labelled `video/webm` and MP3 files labelled
    `audio/mp3`); 5 MB at most.
  - Pages that fail to load say why and offer "Try again"; a word whose language's graphemes don't load is still
    shown with only its segments frozen. After removing a file, a sound or the last segment, keyboard focus moves to a
    nearby control. The language picker updates as soon as a language is added, renamed or deleted; if the chosen
    language is deleted, it falls back to English, else the first language.
  - Both API modes support it: the mock (English a–z and the words cat, dog and map to start with) and the HTTP client
    for the graphemes and words API contract v1, which cl-cms-express-api implements next.
- **CircleCI pipeline and Firebase Hosting deploys** ([spec](specs/006-circleci/spec.md), [docs/deploy.md](docs/deploy.md)):
  every branch and PR runs the quality gates (`npm run verify`) and both deploy builds; every merge to `main` deploys
  the test site (`cms-test.curiouslearning.net`), then checks it live; a `vX.Y.Z` tag deploys the prod site after a
  manual approval, with the restricted `cl-cms-prod` context, and only for a commit that is on `main`. Deploys to one
  site never overlap (CircleCI serial groups). Google Cloud access is keyless (CircleCI OIDC through Workload
  Identity Federation): no key or token is stored anywhere. A failed deploy keeps firebase-tools' debug log, with
  every token removed, as a job artifact. The CI scripts are checked with shellcheck and self-tests.
- Committed per-environment build settings, `.env.cms-test` (mock for now) and `.env.cms-prod` (http), read exactly as
  Vite reads them and required to be literal (no variable expansion). The build refuses a mock prod build, before building and again before deploying.
- `firebase.json`: client-side routes outside `/assets/` fall back to `index.html`, and a missing file under `/assets/`
  answers 404; `index.html` and deep links are revalidated on every load; hashed assets are cached for 10 minutes (kept
  short so a cached 404 can't outlive a rollback); `nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and
  `Permissions-Policy` on every response.
- CI tool, not a project dependency: `firebase-tools` 15.32.1, run with `npx` in the deploy jobs only
  ([research R3](specs/006-circleci/research.md)); shellcheck 0.11.0, installed by the `gates` job only.
- **Accessibility checks** ([spec](specs/004-mui-migration/spec.md)): axe (`jest-axe`) runs on every page for each
  role, the sign-in, server-unavailable, not-found, not-authorized and error screens, and the notes, confirmation,
  token and preview dialogs. In jsdom it finds no violations; jsdom can't paint, so axe's color rules are off there
  and every theme text color is instead tested for WCAG AA on every surface it sits on, in light and dark. A test
  tabs through five pages and checks that every stop shows the focus ring. In Edge, axe with all rules (color
  contrast included) finds no violations, light and dark.
- **Dark mode**: the CMS follows the operating system's light or dark setting.
- `npm run size` (gate 5 of `npm run verify`): builds, checks the chunk graph, and sums Vite's gzip sizes of the code
  every first visit downloads (initial JS) against the 150 kB budget: 134.45 kB on a clean checkout.
- `npm run smoke:prod`: an optional check of the production build in the installed Edge or Chrome (dev dependency
  `playwright-core` 1.63, justified in [plan.md](specs/004-mui-migration/plan.md)).
- Dependencies: `@mui/material` and `@mui/icons-material` 9.4, `@emotion/react` 11.14 and `@emotion/styled` 11.14;
  dev: `jest-axe` 11 and `@types/jest-axe` 3.5 (justified in [plan.md](specs/004-mui-migration/plan.md)).
- **The CMS runs against the real CMS API** (`cl-cms-express-api`, contract v0.3.0) with `VITE_API_MODE=http`
  ([spec](specs/003-http-client/spec.md)):
  - All 44 data operations over HTTP: REST paths, the session cookie on every request, and every answer checked
    against the contract before a page sees it. A wrong-shaped answer shows "The CMS server sent an unexpected
    answer" instead of breaking the page.
  - Sign-in with the role picker when the API uses mock sign-in, sign-out on the server, and the session-expired
    notice when the API says the session ended.
  - Uploads of engines, cores and language packs (with icon) as multipart. Resubmitting the same file after a dropped
    connection doesn't store it twice (an idempotency key).
  - Pack icons from the API, and game previews from the API's sandboxed 30-minute preview links, with the console.
  - Rate limits and uploads still in progress say when to try again. Server errors end with the request id to quote
    in a bug report.
  - Settings: an annotated `.env.example`, a guide (`env.README.md`) for mock, local and production use, typed
    `import.meta.env`, and a development proxy that forwards `/api` and `/health` to the local API
    (`CMS_API_PROXY_TARGET`, default `http://localhost:3000`).
- **Resilience** ([spec](specs/002-resilience/spec.md)):
  - When the CMS can't reach the server at start-up, it says so ("Can't reach the CMS server", with the reason and
    Retry) instead of showing the sign-in screen as if you were signed out.
  - A section that crashes, or whose code can't be downloaded (for example after a new release), shows an error inside
    the page with **Try again** and/or **Reload page**, while the header and navigation keep working. A failure outside
    any section shows a full-page message instead of a developer error screen.
  - A failed sign-out shows "Couldn't sign out: <reason>" and keeps you signed in.
  - Automated keyboard-only checks for signing in, moving between sections, adding and deleting a language, creating
    an MCP token and dismissing its dialog, signing out, and the actions on the error screens.
  - `NetworkError` for a request that got no answer, and `cmsMock.failNextNetwork()` / `cmsMock.setOffline()` to
    simulate an unreachable server.
- **Curious Reader content CMS** as a React single-page app, replacing the server-rendered admin page
  ([spec](specs/001-cms-frontend/spec.md)):
  - Sign-in (Google on the server; a role picker in mock mode), role-aware navigation, and one address per section and
    sub-view, so reloads, links and the back button work. Session expiry returns you to sign-in with a notice.
  - **Languages**: list with game counts, add, edit and guarded delete.
  - **Inventory**: engine → core → language pack tree; promote and demote with cascade confirmation, version notes,
    engine orientation, and a playable preview of language packs with its console.
  - **Manifests**: list and editor. Language manifests use a checklist that saves straight away; "other" manifests use
    an ordered entry list. Development content needs a double confirmation, and the all-development manifest is
    protected.
  - **Upload**: permanent engine and core slug reservation; engine, core content and language pack (+ icon) uploads.
  - **Publish**: a delivery status banner on every page that refreshes itself, publish detail, "what changed since the
    last publish", reconciliation and publish to the PUBLIC bucket.
  - **MCP tokens**: create (value shown once, with copy), list and delete; admins see everyone's tokens.
  - **User Management** (admins): add, change role or auto-add manifest, remove.
- A typed data contract (`CmsApi`) with an in-memory mock seeded with sample data. `VITE_API_MODE=http` switches to
  the real server client, which is being built separately against
  [contracts/cms-api.md](specs/001-cms-frontend/contracts/cms-api.md).
- Dependencies: `react-router` 7.18, `@radix-ui/react-dialog` and `@radix-ui/react-alert-dialog` (justified in
  [plan.md](specs/001-cms-frontend/plan.md)).
- Project scaffold: React 19, TypeScript (strict), Vite 8.
- Styling with Tailwind CSS v4 and shadcn/ui (`Button` in `src/shared/ui`), with theme tokens in `src/index.css`.
- Testing with Jest, React Testing Library and user-event, using `*.spec.ts(x)` files kept next to the code they test.
- Feature-driven folder structure.
- Spec Kit with the Claude Code integration (`/speckit-*` skills).
- Constitution with Principles I–IX, including Spec-Driven AI-Assisted Development and Dependency Discipline, plus the
  rules for delivery artifacts.
- `AGENTS.md` with the spec-driven workflow and dependency policy for AI agents.
- `.specify/templates/test-plan-template.md` for the per-feature test plan, which is generated when a feature is done.
- `npm run verify`, which runs lint, typecheck, test and build.

### Changed

- **Cleanup after the 23 Dec release** ([spec](specs/172-release-cleanup/spec.md), Git Issue #172), with no change for
  users: the contract snapshot the test fixtures are checked against is the API's own again; the slowest
  accessibility test file is split into three that run side by side, with the same 134 checks in the suite.
- **"Launch" has a requirement** (Git Issue #173, documents only): the specs now name what the button does (R-62:
  trying a gameplay document in its game), and record that reading library snapshots and removing superseded versions
  have no screen.
- **Constitution 5.0.0: spec numbers at merge, fast mode by default, CI the one full run**
  ([spec](specs/143-spec-numbers-fast-flow/spec.md), curiouslearning/cl-cms-express-api#137 and #143): a branch no
  longer edits a spec document's version, date or change log, or the TESTSPEC's section 3 counts; it adds change-log
  fragments in `docs/specs/changes/`, and `npm run specs:stamp`, run as the branch's last commit after merging
  `develop`, writes them all (so parallel branches no longer conflict on them). `npm run specs:check` runs first in
  CI's `verify` and, into `main`, refuses any fragment left. Fast mode is the default: each commit runs lint,
  typecheck and the touched folders' own specs (never `--findRelatedTests`, measured too broad here); CI on the pull
  request is the branch's one full run, a red check is fixed one commit per failure, and the release's check step runs
  the gates once locally in the gate container (`env.README.md` section 5). Up to five agents, at most two heavy jobs.
  Principles IV and VIII (item 2) say so too: a change is complete when its gates pass in CI on its pull request, and
  the reviewer runs the fast-mode checks (approved by the maintainer on 2026-12-18).

- **Constitution 4.5.0: review before the pull request, and a daily release** (curiouslearning/cl-cms-express-api#136):
  the CMS flow is nine steps and ends at the merge into `develop`. The independent review runs on the branch once its
  gates pass, before it is pushed, and the pull request lists the findings and the commits that fixed them. A CMS
  release workflow takes `develop` into `main`, meant once each working day; it starts only when a person asks for it,
  and closes the issues it carries. Every part of a multi-part issue must be safe to release alone, or the hold is
  written on the feature map. An exploration workflow answers a question without code, and each issue names its workflow
  before work starts. `AGENTS.md`, `CLAUDE.md` and the TESTSPEC follow.

- **The Curious Learning design system** ([spec](specs/112-design-system/spec.md), Git Issue #112): the app takes the
  design's colours (magenta primary, ink text, warm surfaces, teal info, the design's status tints), a dark scheme
  derived from them, a larger page heading (36px) and 16px card corners. The sidebar is the design's light menu: the
  current item on a magenta tint with a magenta bar and bold text, the name "Curious Learning" in place of the orange
  tile (the logo file is not in the repository yet), and one focus ring everywhere. Every text colour still reaches
  4.5:1 on every surface in both schemes, and the focus ring and field borders 3:1.

- **Contract fixtures checked with every error code** ([spec](specs/110-error-codes/spec.md), Git Issue #110): the
  snapshot of the API contract's schemas is refreshed from the API that lists every error code it sends (v0.4.0, API
  at `98c013e`), so the fixture check no longer sets `SCHEMA_FETCH_FAILED` and `CONTENT_INVALID` aside and checks the
  error fixtures with their own codes. The refresh also brings in `PUBLISH_NOT_RECORDED` and the reworded description
  of an app's schema fetch time. Needs the API's change for #110 merged first. No change in the app itself.
- **Requirements screens stay** (Git Issue #75): Requirement versions, Edit requirements and Language assets stay as
  standing screens reached from the activity library (decided by George Dzavashvili on 2026-12-15). The specs no
  longer list where they live as an open question.

- **The requirements screens are reached from the activity library** ([spec](specs/075-requirements-screens/spec.md),
  Git Issue #75): a language tier links to that language's assets ("<name>'s language assets"), and Requirement
  versions, Edit requirements and Language assets link "Back to the activity library" (Language assets back to the
  tier it was opened from). Where these screens live for good is still an open product question.
- **CI on pull requests into `develop`** (Git Issue #38): `.github/workflows/ci.yml` now runs the same checks
  (`verify`, `ci-scripts`, `workflows`, `image`) on pull requests into `develop` as on those into `main`. They must be
  green before a merge into `main` or `develop`, which GitHub does not enforce on either branch today. Pushes still
  trigger CI on `main` only, and no image is published and no deploy is requested from a pull request or from
  `develop`.

- **Users: deactivate, and re-adding brings the same account back** ([spec](specs/047-user-deactivation/spec.md), Git
  Issue #47): the Users page says **Deactivate** instead of "Remove", because the API keeps the account and its id. The
  confirmation and the "Add user" card say that adding a deactivated user's email again brings back the same account
  and its history; adding an email that is already on the list shows the API's error. Every `AllowedUser` now carries
  the user's stable `id` (and `createdAt`), and the mock follows the API's deactivation rules. The page cannot list
  deactivated users: the API does not return them.
- **Constitution 4.4.0: workflow rules** (curiouslearning/cl-cms-express-api#38): work branches are cut from
  `develop` in their own worktree and their pull requests target `develop`; only `develop` merges into `main`, with a
  light final review and a person's go-ahead. CI runs on pull requests into `develop` too, and a pull request merges
  only when its checks are green. Every pull request into `develop` gets an independent review whose findings become
  tasks. Agents answer Spec Kit's clarify and analyze questions themselves; tests are never optional, and removed code
  takes its tests with it. Fast mode runs `verify` once before the pull request; at most two agents run at once. The
  folder tree no longer lists hooks under `model/`. `AGENTS.md`, `CLAUDE.md`, `README.md` and the TESTSPEC follow.
- **Constitution 4.3.0: living specs and Spec Kit** (curiouslearning/cl-cms-express-api#38): a new section says how the
  four documents in `docs/specs/` and the `specs/<###-feature>/` folders fit together. The four documents are the
  source of truth for the product and a feature's spec governs its own change; every feature ends with one task per
  document it affects; a feature folder takes its GitHub issue's number; small changes (typos, dependency patches,
  config, documentation only) need no folder; fast mode is written down as the one exception to running `verify`
  locally before every commit. `AGENTS.md`, `CLAUDE.md` and the tasks and spec templates follow.
- **Publish page: preview, history and rollback** ([spec](specs/025-publish-history/spec.md), CLT-222, Manifest v2):
  a **Preview** card shows what a publish now would change, by language (added, dropped with the reason, or changed)
  with each app's title, pack and field changes, then the apps left out and why. With nothing to publish, Publish is
  disabled with "Nothing to publish"; its confirmation says how many languages and apps will be live. A **History**
  card lists the revisions newest first (number, state, who, when, counts, "Rollback of revision N", a failed
  attempt's error), 20 at a time, and editors get **Roll back to this** on older published revisions: it confirms,
  puts that revision back as a new one and says so; a refusal is explained, listing the missing apps with their files
  when files are missing. When the live revision is a rollback, a banner warns that the next Publish publishes the
  current CMS data. Contributors see everything without the buttons. `CmsApi.revisions` gains `preview`, `list`, `get`
  and `rollback`, and every revision `rollbackOf` (the API's spec 036, cl-cms-express-api PR #28); the mock implements
  them.

- **Publish page: the live revision and a Publish button** ([spec](specs/021-publish-page/spec.md), CLT-211, Manifest
  v2): the Publish page shows the live revision (its number, when and by whom it was published, its languages and apps
  counts and any stored warning) or "Nothing published yet", and a publish that is running, by its editor's email.
  Editors get a **Publish** button: it asks to confirm, publishes, and says "Published revision N: X languages, Y apps."
  A refused publish is explained in plain words (the missing files with their apps, who is already publishing, nothing
  to publish, a server restart) with "The live content did not change.", or, when it stopped part-way, how many
  languages were already updated and to publish again; when the answer can't tell (no answer, a gateway timeout), it
  says it isn't known whether the publish ran. Contributors see the page without the button. The CMS
  reconciliation, PUBLIC publishing and bucket details are gone from the page, and the delivery banner is hidden on it
  (the other pages keep it until CLT-221). `CmsApi.revisions` (`live`, `publish`) reads `GET /api/revisions/live` and
  sends `POST /api/revisions` with no body and the session cookie only; the mock implements both.

- **Language pack uploads require the app icon** ([spec](specs/019-lang-pack-icon-required/spec.md), CLT-238): the
  upload card is titled "Upload language pack (ZIP + app icon)", labels the field "App icon (PNG)" with the hint
  "Needed for every new version. Without it, the app is hidden from learners.", and refuses, before sending anything,
  an upload without an icon ("Choose an app icon (PNG). Every new version needs one.") or with one over 2 MB ("The app
  icon must be 2 MB or smaller."). This matches the API, which refuses a language pack without its icon (CLT-206),
  since a new version without one would hide a live app. `LanguagePackUpload.icon` is now required (`File`).

- **Library behaviour after review** (spec 016, T025 to T029): selecting a row with Enter or Space moves focus to the panel's
  heading and announces "Details: <text>"; the panel's audio player shares the rows' single playback and everything stops when
  the tab, filter, page, language or selection changes; tabs activate with Enter or Space (arrows only move focus); a
  language switch asks for page 1 at once; a failed list shows only its error; `?page` is limited to 1 to 1,000,000; the
  status text adds "Page X of Y"; the top bar's language picker is hidden on `/library` (the page header has its own). Word
  text, grapheme text, phoneme label and IPA are limited to 100 characters, text is sent in Unicode NFC, the list request
  always sends `limit=50`, usage reference kinds are open strings, a snapshot's `createdBy` may be `null` (contributors), and
  audio addresses outside the API's origin are ignored (no play button).
- **Graphemes and Words pages replaced by the library** (spec 016): the sidebar's Language library group holds
  Languages and Library; `/graphemes` and `/words` (and `/new`, `/:id`) redirect into the library, replacing the old
  URL in history. The forms for letters and words, the image, the sounds with their audio and the word segments are
  the same ones, now hosted in the library's dialogs; the page heading is "Language library" while the sidebar item is
  "Library" (the one route whose heading differs from its link).
- **Look of every page** (spec 015): warm page background, white cards with 12px corners, orange-brown buttons with
  8px corners, 28px bold page titles, pill status chips (`Badge` now uses the status tones, same labels), monospace for
  ids and codes, and the dark scheme re-derived from the same base. Fonts are free system stacks (Arial, Helvetica or
  Liberation Sans; a monospace stack): nothing is downloaded.
- **Sign out moved** to the sidebar's user card; the top bar no longer shows the email, role and button.
- **Section names**: the navigation, the breadcrumb and the page heading now say the same words: Letters & sounds
  (was Graphemes), Content versions (Inventory), Upload content (Upload), Game library (Apps), MCP & developer tools
  (MCP tokens), Users (User Management). The product is named "Curious Learning · Content Management" (browser
  tab, sign-in and error screens, README). The Games group lists Game library first, so the order of sections prefetched
  after sign-in changed with it.
- **Dependencies**: none added or removed (no web font package).
- **Apps** (spec 013): a new app is created with its schema designed in the builder (name, URL and the schema),
  not loaded from the app (the app no longer has to serve a `content-schema.json`); editing an app changes its name
  and URL only. App pages show the active schema version and
  revision, and say when the latest revision is saved but not active.
- **Local development** (spec 013, contract §12): `npm run dev` listens on **5712** (it fails instead of moving when
  the port is busy) and forwards `/api` to the API on **5713** by default.
- The deploy build accepts an empty `VITE_API_BASE_URL` (same origin through the Hosting rewrite) and still refuses a
  settings file that doesn't set it ([spec 011](specs/011-github-actions/spec.md), runbook F5).
- **The test site uses the real API on its own origin** ([spec 010](specs/010-firebase-auth/tasks.md), T020):
  Firebase Hosting forwards `/api/**` to the Cloud Run service `cl-cms-api`, and `.env.cms-test` builds `http` with an
  empty `VITE_API_BASE_URL`. Sign-in cookies and previews work in every browser, the `*.web.app` address is usable,
  and the test bundle holds no environment-specific address. Hosting's page headers no longer apply to `/api/**`.

- Sign-in follows the API's `provider: "mock" | "firebase"`; the retired `"google"` placeholder and its
  `/api/session/google` link are gone. A mock-auth API's sign-in screen now says that Google sign-in isn't configured
  on the server (instead of naming the POC's OAuth settings). The prefetch helper now loads on demand from both the
  sign-in page and the signed-in shell ([spec 010](specs/010-firebase-auth/spec.md)).

- Grapheme sounds and words carry their **public audio link** (`publicAudioUrl`, contract v3 §5;
  [spec 009](specs/009-cms-pickers/spec.md)). The client accepts answers without it (read as no link) while
  cl-cms-express-api adds it; the mock sends it.
- Mock mode: Feed The Monster's seeded content schema is now **2.1.0** (ftm-cms 702627c9), which marks the stone text,
  prompt text and prompt recording for the CMS pickers ([spec 009, T012](specs/009-cms-pickers/tasks.md)).
- **Clearer validation errors everywhere**: when the CMS API refuses a request with only "Request validation failed",
  the message now names the field and the reason from the answer's details, for example "Request validation failed:
  text: Too big: expected string to have <=100 characters" ([spec 007, T034](specs/007-graphemes-words/tasks.md)).
  This applies to every section, not only Graphemes and Words.
- Mock mode: listing graphemes, phonemes or words for a language that doesn't exist answers an empty list, as the
  real API does, instead of an error ([spec 007, T035](specs/007-graphemes-words/tasks.md)).
- Jest runs with 2 workers when `CI=true`: CircleCI's Docker executor reports the host's CPU count, not the job's.
- **The CMS is built with MUI (Material UI)** instead of shadcn/ui, Radix and Tailwind
  ([spec](specs/004-mui-migration/spec.md)). Screens, texts, routes and behavior are unchanged; the look is Material:
  - one theme (`src/app/theme.ts`) carries the former color tokens, light and dark;
  - toasts are small cards in the corner, still announced politely; the sign-in and "Can't reach the CMS server"
    notices are outlined boxes;
  - an editor's engine orientation selector moved from the engine's title row to the top of its content (a control
    inside the title row's disclosure button was an accessibility violation);
  - only what the first screen needs loads at start-up (133 kB gzip, within the 150 kB budget): the signed-in
    shell, the sign-in page, sections, dialogs and the delivery banner load on demand, each with a loading line and,
    if its code can't be downloaded, an error with Reload page; likely-next code is fetched while the browser is
    idle. After signing in a brief "Loading…" shows while the shell arrives, and moving to another section keeps the
    current one on screen until the next is ready;
  - routing is declarative (React Router `BrowserRouter`), with the CMS's own error boundaries;
  - inventory engine and book rows lead with a chevron that turns down when the row is open;
  - light secondary text is slightly darker (`#6d6d6d`) and light error red slightly deeper (`#dd000a`), and hover
    and selected tints are lighter, so text stays AA on tinted areas; raised dark surfaces (dialogs, toasts) use
    the plain paper color.
- Both projects now follow the API's contract (`cl-cms-express-api/docs/openapi.yaml`); the POC endpoint table in
  [001 contracts/cms-api.md](specs/001-cms-frontend/contracts/cms-api.md) is kept for history only.
- The CmsApi contract now requires a rejected request to be reported as `NetworkError`, and the session check to
  answer "no user" (not an error) when nobody is signed in ([errors contract](specs/002-resilience/contracts/errors.md)).
- The Spec Kit init and integration settings (`.specify/init-options.json`, `.specify/integration.json`) are now
  tracked, so every checkout uses the same Spec Kit setup.
- Constitution 2.0.0: tests are Jest `*.spec.ts(x)` files placed next to their target file instead of Gherkin
  `.feature` + `.steps.tsx` files in `__tests__/` (Principle III), and React Router v7 is added to the Technology
  Stack.
- Constitution 3.0.0: agents may run spec → plan → tasks → implement without a routine human review stop (they still
  stop and ask on a real spec gap or product decision); review now relies on per-task commits, an independent QA
  verification pass and human review of the PR or branch before merge (Principle VIII). Task commits must each be
  revertable on their own, keep every gate green, and must not be squashed or rewritten before review.
- Constitution 4.2.0: gate 5 (`npm run size`) also fails on an import cycle between built chunks or a chunk that
  statically imports a lazy one; prefetching may only hint the browser, never import code.
- Constitution 4.1.0: `npm run verify` adds a fifth gate, `npm run size` (at most 150 kB gzip of start-up JavaScript,
  as Vite's build report measures it), and Principle VII says how the budget is kept: load on demand, shared lazy
  chunks, idle prefetching, a loading state and error boundary at every lazy boundary.
- Constitution 4.0.0: MUI (Material UI) with one typed theme replaces shadcn/ui, Radix and Tailwind (Principle V),
  and every page and dialog needs a zero-violation `jest-axe` check plus theme contrast tests (Principle VI).
- Constitution 3.1.0: a defect in an already-committed task is now fixed as a new task appended to `tasks.md`, with
  its own commit under the new task ID, instead of a new commit citing the original task ID.
- Project renamed from `cl-react-app` to `cl-cms-app`.
- The Spec Kit tasks template's Polish phase now ends with verify, changelog and test-plan tasks.
- Jest uses `babel-jest` instead of `@swc/jest`, because SWC's native binding couldn't load on Windows (a
  cache-directory permissions error).

### Fixed

- **Undoing a failed Publish** ([spec](specs/182-rollback-after-failed-publish/spec.md), Git Issue #182): when a publish
  or rollback was attempted after the live revision and did not finish, app users could be left with some of its files,
  and the live revision could not be rolled back to. Editors now see **Roll back to this** on the live revision too, with
  the reason; it puts that revision's files back as a new revision. Before any rollback asks to confirm, the page checks
  that nothing was published or attempted meanwhile, and says so when something was. Needs the API's part, released first or together.
- **Four small fixes from the release review** ([spec](specs/181-release-review-fixes/spec.md), Git Issue #181):
  - Audit log: rows still on screen while another page or a filter's entries load can't be opened; before, such an entry
    opened and then vanished.
  - Users: when a reviewer was changed by someone else while their languages were open, the dialog now shows what they
    have and can be saved again; before, every save was refused until it was closed and opened again.
  - Users: a save of languages cancelled out of no longer closes another reviewer's dialog, and says so if it failed.
  - Languages: the question before a delete no longer says that the language has no content.
- **Another language's version is always made for the language that was checked**
  ([spec](specs/170-version-panel-fixes/spec.md), Git Issue #170): when the language was switched while a check was
  running, the first language's result showed and "Create draft" made the draft for the other one. A check's answer is
  now dropped once the language or the name has changed.
- **Small fixes from the test of `develop`** ([spec](specs/150-small-web-fixes/spec.md), Git Issue #150):
  - No page scrolls sideways at a 1,024 px window any more (Languages, Users, MCP & developer tools, UI text, Library
    and a language's Apps tab did): text kept for screen readers only is 1 px, not as wide as the page, and stays
    inside a table that scrolls sideways.
  - A language's Apps tab says "Goes live" only on apps that are on, not on one that is off or removed.
  - Content versions' "<n> lang" counts languages, not language-pack versions ("4 lang", not "5 lang").
  - Upload content checks a new engine or core slug's format (lowercase letters, digits and hyphens, at most 64
    characters) before asking whether to reserve it for good, and says what a slug may hold.
  - UI text and Activity library have their icons in the sidebar.
  - After a language is deleted, focus moves to the status filter (or to "Add language" after the last one) instead
    of the page; Content versions' delete, notes and preview buttons name their game, so screen-reader users can tell
    them apart.
  - Wording: Upload content calls Languages a page; UI text tells a contributor with no strings that an editor imports
    them; the Add string dialog becomes "Edit the English string" once saved; a confirmation without a description,
    such as removing a recording, is read once.

- **The web app says what the next Publish ships: the pinned versions** ([spec](specs/148-pinned-versions/spec.md),
  Git Issue #148): since the API's Git Issue #121, Publish ships the versions each language manifest pins, but the
  app still said a new upload goes live on the next Publish. After an upload the message now says Publish doesn't
  ship the new version until a manifest pins it, and to move the pin to it, or add the game, on Manifests (a language
  pack names its language's manifest). Content versions names the manifests that pin each version ("Pinned by
  English, Swahili and 1 more", every name in the tooltip) instead of marking the newest "goes live on next Publish",
  and the Activity library's versions table no longer marks the newest "Next Publish". Moving a pin was already on the
  Manifests page (Git Issue #123). The mock API gives each content version the manifests that pin it and publishes the
  language manifests' pins, as the API does.

- **Review fixes for the work merged on 11 December** (Git Issues #44, #46, #47, #53, #76 and #77): the unsaved-edit
  guard asks again on a second Back while its question is open (checked in jsdom only, not yet in real browsers),
  Discard on a tab's first page goes to the home page without the browser's own prompt afterwards, Discard also leaves
  after a reload of the edited page or Forward back onto it, leaving after a save leaves no extra Back entry, and a
  Ctrl, Cmd, Shift, Alt or middle click on a sidebar link opens it as the browser would. Start-up moved into `src/app/boot.tsx`,
  where it is tested, and the start-up failure page focuses its heading and names the tab. "Try again" says "Trying
  again…" until the retry settles (the content page's too) and then puts focus on the page without scrolling. The
  activity library moves focus to the new details after a pick (not on the first load, never to the previous node's
  heading, and not at all when the details fail) and treats a 400 like a 404. On Users, one's own row has no controls, focus
  returns to "Allowed users" after a deactivation, the add form empties after an add, and an add or deactivation
  cannot be sent twice ("Deactivating…" shows meanwhile); the mock refuses changing one's own admin role. The engine card keeps an "already linked"
  message when reloading the engines fails. Tests: the contract snapshot was refreshed (`McpToken.expiresAt`), the
  fixture check refuses undeclared properties and unmapped exports, the coverage list is pinned, the architecture
  check keeps UI out of `model/`, the focus check must reach `main`, and the requirements builder has a spec, with an
  axe check now that its "Import a file" is a real button. Tests
  and code left behind by the Manifests removal are gone: absence-only cases, the clickable `Badge` and `StatusChip`
  variants, `UserType`, and the mock's promote and demote fields.

- **Small web screen fixes** ([spec](specs/077-web-screen-fixes/spec.md), Git Issue #77 in the API repository): a
  start-up failure now shows "The CMS couldn't be loaded" with Reload page instead of leaving "Loading the CMS…";
  Content versions, Upload content and Users offer "Try again" when they fail to load; an edited schema or requirements
  list asks before the sidebar, the navigation drawer or the browser's Back leaves it; adding or editing a language is
  a page of its own, returning to the language's page when opened from it; the picker's language list is no longer
  fetched on every navigation (it refreshes on return to the tab); and wording is corrected (the MCP endpoint
  `/api/mcp` with a bearer token only, sounds added in the Library, missing packs uploaded on Upload content, "Language
  code is required", role names in words). The README's routes and file names are brought up to date.
- **CI tests finish again** ([spec](specs/022-ci-test-speed/spec.md)): the `verify` job had failed since 2026-11-20 with
  Jest timeouts (Jest took 1005 s of the 20-minute job), so no frontend change reached the test environment. The
  cause was jsdom's selector engine (nwsapi 2.2.28) behind `getComputedStyle`, which role queries and axe call on every
  element: an identifier expression that backtracks exponentially on MUI NativeSelect's `:has()` rule, and a
  1000-entry compiled-selector cache that missed on every lookup once the stylesheet had more rules. The Jest
  environment (`src/test/jsdom-environment.cjs`) now loads nwsapi with those two lines fixed; what selectors match is
  unchanged, no test was weakened and no dependency was added. Locally with `CI=true`: the a11y suite 229 s → 38 s,
  the whole suite 326 s → 119 s.

- **UX and visual design review fixes** ([spec 015](specs/015-ux-visual-design/tasks.md), CLT-151, T022 to T028):
  the navigation drawer closes when the window reaches `md` (it only hid before, so the app stayed `aria-hidden`
  behind it); the current page has a non-colour cue (a 3px accent bar and bold text) besides the tint and
  `aria-current`; shared components: `sx` on `SectionCard`, `FilterBar` and `ListDetailLayout`, `SectionCard`
  `titleRef` and `titleTabIndex`, `PageHeader` takes `actions` or legacy `children` and a `ReactNode` title,
  `StatusChip` and `Badge` take `aria-label` only when interactive; the scrollable detail panel is keyboard-focusable;
  layout nits (user-card initial by whole code point, avatar `referrerPolicy`, menu button `aria-controls`,
  breadcrumb keys, nav icon slot); the unknown-route page uses `PageHeader` with the title "Not found" so its h1
  matches the breadcrumb; the Import dialog "asks before replacing unsaved edits" test has a 30 s timeout so it
  doesn't fail on a loaded machine.
- **Content Form with several levels open**: each open level (or other list item) now has its own field ids. Before,
  a second open level's fields had no accessible name, and their labels, help, problems and "Not in CMS" hints pointed
  at the first level's fields for screen readers ([spec 009, T017](specs/009-cms-pickers/tasks.md)).
- A Languages test that failed now and then under `npm run verify` waits for the page to navigate
  ([spec 007, T017](specs/007-graphemes-words/tasks.md)).
- From the first browser QA run ([spec 005](specs/005-qa-followups/spec.md)):
  - After someone signs out, the next person to sign in starts on Languages instead of the previous person's last
    page (which could be "Not authorized"). After a session expires, only the same person returns to their page.
  - MCP token "Created" and manifest "Last edited" show local time, like the rest of the CMS, with the full date,
    time and time zone on hover.
  - Every error message from the server that carries a request id shows it, refusals (4xx) included.
  - "Can't reach the CMS server" explains what happened in plain words (for example "The CMS server isn't responding
    right now"), with the technical detail in small print.
  - An upload in progress shows a spinner and "Uploading…".
  - After the final QA round: a request from the previous session that fails late no longer signs the next person
    out; table times are read once and their tooltip isn't cut off; the outage heading fits the reason (a busy or
    refusing server isn't "unreachable").
  - After the second browser run: the right landing page also when a page's requests fail together after a session
    ends; the full time in tables is reachable by keyboard and screen reader; the outage screen no longer repeats
    itself and explains 429 (too many requests) and 403 (refused).
- Found by the final QA round, before release: "Reload page" after a failed confirmation threw instead of
  reloading; hovered or pressed filled buttons in dark mode (error, success) were below AA contrast.
- Found by the second browser QA run, before release: the production build crashed on first render (a chunk
  cycle from chunk grouping, now reverted and checked by gate 5); a failed background prefetch could break a section
  until a reload (prefetching now only hints the browser); the confirmation's retry after a failed download couldn't
  work (it now asks for a reload); page-level loading showed a bare "Loading…" (now centred, with a placeholder
  before the app starts).
- Found by the browser QA run of the MUI build, before release: buttons, navigation links, badges and text links
  showed no keyboard focus ring; muted text showed in the full text color and OK marks lost their green; some text
  on tinted areas (Inventory, light) and in dark dialogs was below AA contrast; collapsed inventory books had no
  expand marker; and the whole app went blank if the confirmation dialog's code failed to download (it now says so,
  changes nothing, and retries next time).
- A manifest entry's user type that the CMS doesn't know is kept, shown as "(unknown: <value>)" and saved back
  unchanged, instead of being erased on save.
- A trailing slash on `VITE_API_BASE_URL` is ignored.
- The game preview keeps its frame after the 25 s "may be hung" warning, so a slow game can still be watched; it
  counts as running only once the game has really started (not when its page is merely parsed), ignores console
  messages while it has no frame, and is sandboxed like the API serves it.
- An upload can't be sent twice by pressing its button again while it runs, and resubmitting after a dropped
  connection reuses the upload's key even after other fields were tried in between, so the server never stores it
  twice.

- A sign-out pressed twice sent two requests; a malformed session answer could leave the CMS stuck loading; a thrown
  non-error showed raw text on the error page.
- Closing a dialog (confirmations, version notes, the token reveal, the preview) returns focus to the control that
  opened it, instead of dropping it on the page body.
- Spec tests that could time out or race under full-suite load (language form, manifest editor, checklist, entry list).

### Removed

- **The Asset requirements page** ([spec](specs/075-requirements-screens/spec.md), Git Issue #75): the trial page
  that said "POC for CLT-129" is retired into the activity library, which shows the lists in force and checks any
  language. Its address (`/inventory/requirements`) opens the activity library at the same game, book and language
  (so on the language's check), or Language assets for a link with only a language; Content versions no longer has
  an "Asset requirements" button.
- **The old publishing model** ([spec](specs/044-remove-old-model/spec.md), Git Issue #44): the delivery banner, which
  asked `GET /api/publishing` on every signed-in page, is gone, with the unreachable Manifests pages
  (`src/features/manifests`), the hidden channel button (promote and demote) and the client calls behind them
  (`CmsApi.publish`, `CmsApi.manifests`, `content.promote`, `previewDemote`, `demote`). Content items and previews no
  longer carry a channel, so the Preview dialog's title is the item's title; users no longer carry an auto-add
  manifest. The language delete rule, the publish preview's pack problems and the MCP token hints lose their
  old-model words. Old `/manifests` links still land on the languages list. The mock drops its manifests, delivery
  state and `failNextPublish`.
- **Reload schema**, the schema address and "loaded from the app" on app pages, and uploading or fetching a schema
  in the app form (spec 013): schemas are versions now, saved in the builder or imported into it.
- Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `src/index.css`), shadcn/ui (`components.json`),
  `cn()` with `clsx` and `tailwind-merge`, `class-variance-authority`, `lucide-react`, `@radix-ui/react-dialog`,
  `@radix-ui/react-alert-dialog`, `@radix-ui/react-slot`, and the Jest CSS stub `identity-obj-proxy`.
- `jest-cucumber` dev dependency, replaced by plain Jest spec files.
- The example `counter` feature, replaced by the CMS.

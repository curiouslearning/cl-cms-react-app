# PRD — Curious Learning CMS (web)

**Status:** v0.42 (Git Issue #57) · **Last updated:** 2026-12-31
**Trace targets:** DEVSPEC v0.57 · UISPEC v0.49 · TESTSPEC v0.59

The Curious Learning CMS is one product in two repositories. Its product requirements are written once, in
`docs/specs/PRD.md` of `cl-cms-express-api`, which is the source of truth for why the product exists, who uses it
and what it must do. This document does not repeat that text. It says what the web app's part of the product is and
which requirement ids (R-01 to R-66) the web app delivers, so this repo's DEVSPEC, UISPEC and TESTSPEC can cite them.

Written from the API repo's PRD v0.1 and from reading the code at `4614e2f`; not checked by running the app.

---

## 1. Summary

`cl-cms-react-app` is the single-page web app Curious Learning staff use to work with the CMS: languages and their
library with the parent app's UI text, games and their versions (with the activity library, every game in three tiers), gameplay data, asset requirements, publishing, personal MCP tokens and users. It
holds no data of its own; everything is read from and written to the CMS API. A mock data layer lets it run without
the API for development and tests.

## 2. Who uses it

Signed-in staff in one of three roles: `admin`, `user` (an editor) and `contributor`. The roles and what each may do
are defined in the API repo's PRD (section 3) and shown screen by screen in this repo's UISPEC. AI assistants, game
developers and the Curious Reader app do not use the web app.

Outside reviewers (Git Issue #61) sign in as `asset-reviewer` or `game-reviewer` and see one read-only page, in the
languages an admin gave them. Nobody is one until an admin adds them on Users, which waits for the owner's word.

## 3. Goals and non-goals

The product goals G1 to G5 are in the API repo's PRD (section 4). The web app's part:

- Staff can do every day-to-day task from a browser without developer help (G1, G2, G3).
- The app shows and routes only to what the signed-in role may use (R-02).
- The app stays usable and accessible when something fails (R-46).

Non-goals: no learner data (R-43), no business rules of its own (the API decides; the web app only repeats checks
to give faster feedback), and no MCP or public surfaces.

## 4. Requirements the web app delivers

The full wording of each requirement is in the API repo's PRD (section 6). "Web feature folder(s)" is under
`src/features/` unless a path is given.

| ID | Requirement (short title) | Web feature folder(s) |
|---|---|---|
| R-01 | Google sign-in through Firebase, allowlist re-checked every request | `auth` |
| R-02 | Role-based access (admin, user, contributor; the reviewers are R-59) in the API and the web app | `auth` |
| R-03 | Admin manages users; removal deactivates and keeps the stable id; every user is listed, active or deactivated, and a deactivated one can be reactivated | `users` |
| R-04 | Personal MCP tokens (upload/edit), shown once, capped at the owner's role | `tokens` |
| R-06 | Language create, list, read and edit, with counts | `languages` |
| R-07 | Language status machine (draft, active, retired) | `languages`, `current-language` |
| R-08 | Seed a draft language from the English template | `languages` |
| R-09 | Delete a language only when it is empty | `languages` |
| R-10 | Library assets CRUD with stable keys | `library`, `graphemes`, `words` |
| R-11 | Library media (pictures, recordings) and public media URLs | `library`, `graphemes`, `words` |
| R-12 | Asset usages, and refusing to delete referenced assets (syllables and sentences included) | `library` |
| R-13 | Browse the library (summary, filters, detail, current language) | `library`, `current-language` |
| R-14 | Library snapshots | `library` |
| R-16 | Engine and core slug reservation | `upload` |
| R-17 | Engine settings (orientation, cacheable) and cores | `inventory`; `activity-library` (read only) |
| R-18 | Upload ZIP packs as versions and extract them to the content store (editors and admins signed in, and any token on the API; a contributor signed in no longer, Git Issue #83) | `upload` |
| R-19 | Content versions inventory: notes, delete a version, superseded clean-up | `inventory`; `activity-library` (read only) |
| R-21 | Activity library: engines, books and language tiers as one tree, with per-engine and per-language detail | `activity-library` |
| R-20 | Pack preview through a capability URL; a language's game played with the library as it is now, before Publish (Git Issue #57, the library half) | `preview`, `inventory`, `languages` |
| R-22 | Schema apps linked to an engine | `apps` |
| R-23 | Schema builder (references to graphemes, words, sounds, syllables and sentences), versions, import and activation | `apps` |
| R-24 | Gameplay documents with validated content versions and resolved references (syllables and sentences picked like words) | `apps` |
| R-26 | Asset requirement lists, with versions, activation and log | `requirements`; `activity-library` (the list in force, read only) |
| R-27 | Check a language against requirements | `activity-library` (any pickable language, with or without versions of the game, for every role); `requirements` (an unsaved list's dry run, admins) |
| R-28 | Language asset set and per-app checks | `requirements`; `activity-library` (one app's check) |
| R-29 | Automatic language app list, with problems listed | `languages` |
| R-30 | Per-language app overrides | `languages` |
| R-32 | Publish (v2) as a revision | `publish` |
| R-33 | Publish preview | `publish` |
| R-34 | Live revision, history and rollback | `publish` |
| R-38 | MCP server and tool rules | `tokens` |
| R-41 | Input validation, error envelope, OpenAPI contract | all (`src/shared/api`) |
| R-43 | No learner data | all |
| R-46 | Web app resilience and accessibility | `src/app`, `auth` |
| R-47 | UI text: the app's English file, translations, recordings | `ui-text` |
| R-48 | UI text review (draft, out of date, approved) and audit | `ui-text` |
| R-49 | A language's UI text file for the app, to download | `ui-text` |
| R-51 | Home: what needs attention, in one read (counts, apps that can't be published, short library checks, UI text gaps, the live revision and the next publish, each language's readiness) | `home` |
| R-52 | Manifests: each language's language manifest and other manifests, with name, purpose, version and last change; create, rename, describe, delete | `manifests` |
| R-53 | A manifest's games with the version each part pins, newer versions, problems, asset check; add, remove, move a pin, on or off, retitle, reorder | `manifests`; `inventory` (each version names the manifests that pin it, Git Issue #148; a pinned version can't be deleted) |
| R-54 | Audit log: admins read every change (who, what, when), narrowed by person, kind of record and days, and open an entry | `audit-log` |
| R-55 | Manifest states (Development, QA, Production): editors promote to QA and move back; a manifest in QA can't be changed; Publish ships QA and Production, not Development | `manifests`; `publish` (the preview's drop reason) |
| R-56 | An AI client's writes to a gameplay document land as drafts, never served; a signed-in editor accepts or discards each | `apps` |
| R-57 | An editor creates another language's version of a gameplay document from that language's library: what is missing is listed by type, else it is stored as a draft | `apps` |
| R-58 | An AI client's letter pictures and recordings land as drafts, never served; a signed-in editor finds them from the list ("Draft waiting") and accepts or discards each | `library` |
| R-59 | Outside reviewers sign in with limited access: an asset reviewer reads text, pictures and recordings, a game reviewer the published games (what is live, not what staff changed since), in their languages only; an admin adds them and picks the languages, only where the server's `REVIEWERS_ENABLED` is on (off by default) | `review`, `users`, `auth` |
| R-61 | An item and each of its recordings has a review state (Not reviewed, AI checked, Native reviewed, Problem found): staff see it, its history and a filter; editors set it or comment. Information only | `library` |
| R-62 | Anyone signed in (contributors included) tries a gameplay document in its game from the app page ("Launch"), disabled with a reason when the app would get nothing | `apps` |
| R-63 | Recording worklist: what still needs a recording in a language, what a game needs first, with what each game still needs and what is still to be created for it, which editors add there; editors upload a recording, or record it in the browser, straight onto the item | `worklist` (reached from `library`) |
| R-64 | Groups: a pilot, a study or one arm of it gets its own manifest in a language, everything else is the normal content; editors create, describe, give, take away, close and reopen; nothing reaches phones yet | `groups`; `manifests` (a manifest a group lists is not deleted) |
| R-65 | Review assignments: an editor asks one admin or editor to check a range of a language's letters, syllables, words or sentences by a date, with one of three checklists; that person answers item by item, which sets the review states of R-61, can leave an item half answered and finish it later, and sees what changed since its last review; a finished assignment is not cancelled; staff see who has what and how far it is. **Off for everyone until the server's `REVIEWERS_ENABLED` is on** (off by default): no menu item and no page | `review-assignments` |
| R-66 | Build provenance: a content version's page says who uploaded it (user id and role, never a name or an email), when and with which checksum, and what the newest Publish that sent it was made from: per language the library snapshot, the review states and each item's audio fingerprint, as they were then. What was not recorded reads "Not recorded" | `inventory`; `library` (the snapshot) |

Notes on what is partly built in the web app, as found while writing these specs:

- R-19: the web app has no screen for removing superseded versions, by decision (#78, 2026-12-28).
- R-14: the client can list and read library snapshots, but no screen lists them until after cutover, by
  decision (#78, 2026-12-28). One snapshot has a read-only page, which R-66 links to (Git Issue #58).
- R-66: the first part of Git Issue #58 (roadmap F21): versions uploaded as a ZIP, and publishes. A version built from
  a snapshot waits for one-step build (#56), and the developer route for #59. Nothing is filled in for older uploads and
  publishes. The API's part releases first.
- R-26, R-27: the activity library shows the requirements lists in force and the library check; the trial "Asset
  requirements" check page is retired into it (Git Issue #75). R-27 is fully met for every role: the activity library keeps
  a check path (decided by George Dzavashvili on 2026-12-15), and a game's or a book's details check any pickable
  language, also one with no versions of it yet (limiting it to the pickable languages is the implementation's
  choice). Versions and activation, editing, dry runs and import (R-26), and a language's asset set (R-28), stay on
  the requirements screens (`requirements`), kept as standing screens reached from the activity library (decided by George Dzavashvili on 2026-12-15).
- R-51: the Home page (Git Issue #111) shows the API's summary read only; the "manifest failing its cross-check" row
  is not built: the Manifests page (Git Issue #123) shows each manifest's cross-check, but Home does not yet.
- R-52: the Manifests page (Git Issues #123 and #116) lists the manifests, grouped, beside the selected one, for every
  role; editors create study, pilot and other manifests, rename and describe any, and delete all but a language
  manifest. A manifest in QA can't be changed: the page offers no change and says why (Git Issue #122).
- R-64: the Groups page (Git Issue #65, roadmap Stage 4, F15) is slice 1: groups and the manifest each gets are
  prepared, and every state of the page says that groups don't reach phones yet. Not built: published files for a group,
  the lock on a study's manifest, links or QR codes for joining (slice 2, which Stephanie and Creesen confirm first) and
  random splits (#66). A group holds nobody's name, phone number or device id (R-43): the dialogs ask not to write them,
  and nothing checks the text. The API's part releases first.
- R-65: the Review assignments pages (Git Issue #62, roadmap F17) are the first part: letters, syllables, words and sentences,
  assigned to admins and editors. No email is sent: overdue work is marked and listed first. Not built: games,
  asking for a new recording, outside reviewers, UI text, and a first pass by AI (#42). The API's part
  releases first.
- R-55: the Manifests page (Git Issue #122) shows each manifest's state, and editors promote a manifest from
  Development to QA and move it back, behind confirmations, with the API's refusals in words (the cross-check lists the
  games that fail). Publish's preview names a language dropped because its language manifest is in Development. Not
  built: links to the QA files (where they live is still to settle with the parent app team) and a state hint on the
  Languages Apps tab (its change refused in QA shows the API's reason). This web part and the API's part (its pull
  request #156) are released together.
- R-54: the Audit log page (Git Issue #171) reads the API's log, for admins only and read only. An entry names the records
  a change touched, not their values before and after, as the API keeps none, except one: an entry of a change to a
  person's role or review languages, or of their being added or removed, shows the role and languages they had and have
  (Git Issue #178; it works with an API without that part, whose entries hold none). An entry that names a person also
  shows their email in its panel, in a "Person" fact ("People" when there are several), while the id stays under
  "Records" (Git Issue #200). Not built: a record's history on its own
  page (the API's `record` filter), and export; how long entries are kept is open. Also not built: an address of one
  entry. No route reads one entry, so a link to an entry names its page of the log too, and stops finding the entry once
  new entries have moved it to a later page; the page then says so. The API's part releases first.
- R-59: the review page (Git Issue #61) only reads. Not built: assignments, checklists, verdicts and comments (#62). A
  reviewer sees every asset or published game of their languages until then. The API's part releases first, and its
  setting `REVIEWERS_ENABLED` stays off until the owner says so and a release with these roles is the one before. The same
  setting switches the review assignments of R-65 (Git Issue #62), for staff too.
- R-58: the library's asset panel (Git Issue #83) shows each pending picture or recording an AI client sent as
  "Waiting for review", in words, with its file; editors accept or discard it. The sample data holds one, on the word
  "map". Not built: a list of every media draft across the library, and a mark on the list's rows. The API's part
  releases first.
- R-61: the library (Git Issue #40) shows each item's state on its row and panel and each recording's in "Recordings", filters
  by state and by what changed since its review, with
  the history of who set what and when (names for editors only). Not built: anything that depends on the state (the asset
  requirements and Publish do not read it), a state for UI text, and reviewers setting it for their languages (#62; their
  roles are off). The API's part releases first.
- R-60: the library's asset panel (Git Issue #39) lists every recording a letter's sounds, a word, a syllable or a
  sentence was served, each with its number, note, uploader (editors only), time and player, the one served marked in
  words; an upload takes a note, here and on a letter's sounds.
  Removing a recording says it is kept, and deleting a language that has recordings shows the API's refusal (R-09). Not built: an old snapshot's recordings and a deleted
  item's (the API answers both; the web has no screen that shows either). The API's part releases first.
- R-63: the Recording worklist page (Git Issue #41) lists a language's letters, syllables, words and sentences without a
  recording, by kind and by game, and what each game switched on there still needs: a game whose
  requirements are met needs no recording. An editor's upload takes a note and
  becomes the item's served recording (R-60); it is a chosen file, or one recorded with the microphone in the browser, in
  WebM or Ogg, as the browser makes it. What a game asks for
  and the library does not have shows as lines "to be created", from which an editor creates the real item in the library. A line
  is worked out from the games' rules, never stored or published (the product owner's choice). Not built: recording
  elsewhere than on this page. The API's part releases first.
- R-56: the content form (Git Issue #120) shows a document's pending drafts as a note and a shown draft as a
  read-only "Draft, not live" region where editors accept or discard it; the contents table marks a document with a
  draft, and the version history names each draft's status. Not built: one list of every draft across the apps, and
  editing a draft before accepting it (accept, then edit the live version). The API's part releases first.
- R-57: the content form (Git Issue #55) has "Another language’s version" for editors on a live version: a check of
  the target language's library lists what is missing by type and gives each item that several target items could
  match a picker, and when nothing is missing and each has a choice, "Create draft" stores the draft, always for the
  language checked, and opens it for review (R-56; Git Issue #170). Not built: choosing another target item for one
  the library matched by itself (the API takes it), a partial version, a link to the worklist of missing recordings (R-63) and starting from an empty
  journey. The API's part releases first.
- R-53: editors add and remove games, move a pin, switch a game on or off, retitle and reorder it there; the page also
  shows the language library assets the language's visible apps need and what the manifest's games are short of (from
  the language's asset set; a per-manifest set and a download size need an API change). Content versions names the
  manifests that pin a version it can't delete (R-19).

## 5. Requirements with no web part

| ID | Requirement (short title) |
|---|---|
| R-05 | Session-only actions refuse bearer tokens |
| R-15 | Bulk library upsert over MCP with a dry run |
| R-25 | Public gameplay documents |
| R-31 | v2 file format, validation and language order |
| R-35 | Channels, promote and demote (old model) |
| R-36 | Curated manifests (old model) |
| R-37 | Delivery status and rebuild/publish requests (old model) |
| R-39 | Claude connector over OAuth 2.1 |
| R-40 | Game developer spec, public and through MCP |
| R-42 | Who and when recorded on writes |
| R-44 | PostgreSQL with reversible, expand/contract migrations |
| R-45 | Operability (health, rate limits, logs, shutdown, CI deploy to test) |
| R-50 | Copy an environment's content into an empty environment (export, load, verify) |

R-35 to R-37 belong to the old publishing model, which Manifest v2 (spec 023) replaced. The web app delivered them
until spec 044 removed their code: the channel button, the Manifests pages, the delivery banner and the client calls
behind them. `/manifests` is now the Manifests page of R-52 and R-53 (Git Issue #123). Their API side is removed by the API's own
change (Git Issue #45).

## 6. Measures of success

The repo states no product measures. Its engineering gates are `npm run verify` (lint, typecheck, tests, build and
the bundle size budget), test coverage of at least 80% on statements, branches, functions and lines (the API's floor,
spec 076), and zero automated accessibility violations (`src/app/a11y.spec.tsx`, `a11y.library.spec.tsx`, `a11y.forms.spec.tsx` and the per-role `src/app/a11y.<role>.spec.tsx`). Details are in the TESTSPEC.

## 7. Constraints and risks

Product constraints and risks are in the API repo's PRD (sections 8 and 9). Specific to the web app:

- Stack: React 19, Vite, React Router 7, MUI, strict TypeScript; versions are in the DEVSPEC.
- The start-up JavaScript must stay within the size budget checked by `npm run size`.
- Risk: old-model wording. Spec 044 removed the old publishing model's code; the Languages list still has "In
  production" and "In development" columns, fed by counts the API may stop sending. Replacing them is an open product
  decision.
- Risk: the web app's API fixtures are written by hand. A test checks each one against a committed snapshot of the
  API contract's schemas, but the snapshot is refreshed by hand and no check compares it with the API repo.

## 8. Change log

- 2026-12-07 — george dzavashvili — First draft, derived from the API repo's PRD v0.1, for the code on `main` at `4614e2f`.
- 2026-12-10 — Bernhard Cena — R-47 to R-49 (UI text, Git Issue #43) delivered by the new `ui-text` feature.
- 2026-12-11 — George Dzavashvili — R-35 to R-37 (the old publishing model) move to the requirements with no web part, as spec 044 removes their web code (Git Issue #44).
- 2026-12-11 — George Dzavashvili — Measures of success: `verify` now holds test coverage at 80% (spec 076, Git Issue #76).
- 2026-12-11 — George Dzavashvili — R-21 (the activity library, Git Issue #46) delivered by the new `activity-library` feature, which also shows R-17, R-19 and R-26 to R-28 read only.
- 2026-12-11 — George Dzavashvili — Merge of the activity library (Git Issue #46) with specs 044 and 076: section 5 no longer says R-21 has no web screen, and keeps R-35 to R-37 as removed.
- 2026-12-11 — George Dzavashvili — R-22 (Git Issue #53, web part): the web app now shows and sets a schema app's engine link, so it is no longer listed as partly built.
- 2026-12-11 — George Dzavashvili — Merge of the engine link (Git Issue #53) with specs 044, 046 and 076: both sides kept; section 4's notes keep the activity library's R-26/R-27 note without the R-22 one.
- 2026-12-14 — George Dzavashvili — Section 7's risks follow the review fixes (Git Issues #44, #76): the two publishing models are gone, leaving the Languages list's old columns, and the fixtures are checked against a snapshot of the contract, which itself is refreshed by hand.
- 2026-12-14 — George Dzavashvili — R-26 to R-28 (Git Issue #75): section 4's table gives R-27 to the activity library, and its note says the Asset requirements check page is retired into the activity library, the other requirements screens stay until #75's open question is answered, and a language without versions of a game can no longer be checked against it.
- 2026-12-15 — George Dzavashvili — R-27 (Git Issue #75, review of PR #34): the activity library checks any pickable language, also one with no versions of a game, for every role, so R-27 is fully met again; section 4's table and note say so and no longer record a narrowing.
- 2026-12-15 — George Dzavashvili — Section 4's R-26/R-27 note (Git Issue #75, second review of PR #34): the owner's decision is keeping a check path; checking only pickable languages is marked as the implementation's choice.
- 2026-12-15 — George Dzavashvili — R-26 to R-28 (Git Issue #75): section 4's note records that the three requirements screens stay as standing screens reached from the activity library (decided by George Dzavashvili on 2026-12-15), so #75's open question is settled.
- 2026-12-16 — George Dzavashvili — Trace targets (Git Issue #112): DEVSPEC v0.18, UISPEC v0.13 and TESTSPEC v0.18, which take the Curious Learning design system; no requirement changes.
- 2026-12-16 — George Dzavashvili — Trace targets (Git Issue #112): DEVSPEC v0.19, UISPEC v0.14 and TESTSPEC v0.19, which take the design system's review fixes; no requirement changes.
- 2026-12-16 — George Dzavashvili — R-51 (the Home page, Git Issue #111) delivered by the new `home` feature; R-50 (content copy, API only) listed with the requirements that have no web part; trace targets DEVSPEC v0.20, UISPEC v0.15 and TESTSPEC v0.20.
- 2026-12-16 — George Dzavashvili — R-03 (Git Issue #117): the Users page lists every user, active or deactivated, and reactivates a deactivated one from its row; trace targets DEVSPEC v0.22, UISPEC v0.17 and TESTSPEC v0.22.
- 2026-12-17 — George Dzavashvili — R-12, R-23 and R-24 (Git Issue #114, F9): reference fields may point at syllables and sentences, the content form picks them and their usages block deletes; trace targets DEVSPEC v0.23, UISPEC v0.18 and TESTSPEC v0.24.
- 2026-12-18 — George Dzavashvili — R-52 and R-53 (manifests, Git Issue #123) delivered by the new `manifests` feature, partly, with `inventory` naming the manifests that pin a version it can't delete, and `/manifests` no longer redirects to the languages list.
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): section 6 names the per-role accessibility spec files beside `a11y.spec.tsx`.
- 2026-12-19 — George Dzavashvili — R-52 and R-53 (Git Issue #116): the Manifests page now creates, renames, describes and deletes manifests and switches, retitles and reorders their games, and shows the language library assets a manifest's games need.
- 2026-12-21 — George Dzavashvili — Manifest states (Git Issue #122, F13): R-55 delivered by `manifests` and `publish`, the R-52 note that a manifest in QA can't be changed, and the R-55 note with what is not built and the joint release with the API's part.
- 2026-12-22 — Bernhard Cena — R-53's row says Content versions names the manifests that pin each version (Git Issue #148).
- 2026-12-22 — George Dzavashvili — R-56 delivered by `apps` (Git Issue #120, F9): an AI client's draft shown plainly as a draft that a signed-in editor accepts or discards, with the note of what is not built.
- 2026-12-22 — George Dzavashvili — R-57 delivered by `library` (the web half of Git Issue #83): an AI client's picture or recording shown plainly as waiting for review, which a signed-in editor accepts or discards, with the note of what is not built; R-18 names editors and admins as the ones who upload signed in, while any token, an `upload` token included, still uploads on the API; R-57's web half also lets an editor find the items with a draft waiting from the list.
- 2026-12-23 — George Dzavashvili — R-57 delivered by `apps` (Git Issue #55, F7): the content form's "Another language’s version" lists what the target library lacks by type and, when nothing is missing, stores the draft and opens it, with the note of what is not built.
- 2026-12-23 — George Dzavashvili — The merge with #83's web half: #83 had cited R-57, which the API's PRD (on its develop) gives to Git Issue #55, so the web's references to the media drafts of Git Issue #83 cite R-58.
- 2026-12-28 — George Dzavashvili — Git Issue #173: R-62 (trying a gameplay document in its game from the app page) is delivered by `apps`.
- 2026-12-28 — George Dzavashvili — Git Issue #173: the notes on R-19 and R-14 say the missing screens are by decision (#78, 2026-12-28).
- 2026-12-28 — George Dzavashvili — Cleanup after the 23 Dec release (Git Issue #172): section 6 names the two accessibility spec files split out of `a11y.spec.tsx`.
- 2026-12-28 — George Dzavashvili — R-57: an editor chooses the item for a reference several target items could match, and the draft is always for the language checked (Git Issue #170).
- 2026-12-28 — George Dzavashvili — Audit log page (Git Issue #171): R-54 delivered by the new `audit-log` feature for admins, with what is not built (a record's history on its page, a lasting link to one entry, export, retention).
- 2026-12-28 — George Dzavashvili — R-59 delivered by `review`, `users` and `auth` (Git Issue #61): an outside reviewer's one read-only page, and an admin letting them in with their languages; section 2 names the two roles.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the reviews (Git Issue #61): R-59 says a game reviewer reads published games only, and that an admin adds reviewers only where the server's `REVIEWERS_ENABLED` is on.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the second security review (Git Issue #61): R-59 says a game reviewer reads what is live, not what staff changed since.
- 2026-12-29 — George Dzavashvili — Audio as a managed asset, the web half of Git Issue #39 (`specs/039-audio-managed-asset`): R-60 says what the web shows of an item's recordings, that a language with recordings is not deleted, and what is not built.
- 2026-12-30 — George Dzavashvili — Audit log, a person's access (Git Issue #178): the note on R-54 says that an entry of a change to a person's access shows the role and languages before and after.
- 2026-12-30 — George Dzavashvili — Review status of library items and recordings, the web part (Git Issue #40, `specs/040-asset-review-status`): new row R-61 with what the web shows of review states and what is not built.
- 2026-12-30 — George Dzavashvili — Recording worklist, the web half of Git Issue #41 (`specs/041-recording-worklist`): R-63 delivered by the new `worklist` feature, with what is left to slice 2.
- 2026-12-30 — George Dzavashvili — R-63 after the reviews (Git Issue #41): a game whose requirements are met needs no recording.
- 2026-12-30 — George Dzavashvili — R-64 (groups, Git Issue #65, slice 1) delivered by the new `groups` feature, with `manifests` naming the groups that keep a manifest from being deleted, and what is not built (nothing reaches phones until slice 2).
- 2026-12-30 — George Dzavashvili — R-63: editors record in the browser on the worklist's upload dialog (Git Issue #41, slice 2, `specs/175-worklist-recording`); placeholders for the items a new game needs wait for a product decision.
- 2026-12-30 — George Dzavashvili — R-63: the recording worklist shows what is still to be created for the games, and an editor adds it from there (Git Issue #41, slice 3, `specs/191-worklist-placeholders`).
- 2026-12-30 — George Dzavashvili — R-65 (review assignments and checklists, Git Issue #62, slice 1) delivered by the new `review-assignments` feature, with what is not built yet named.
- 2026-12-30 — George Dzavashvili — R-65 is off for everyone until the server's `REVIEWERS_ENABLED` is on (Git Issue #62, `specs/196-review-assignments-gate`): no menu item and no page.
- 2026-12-30 — George Dzavashvili — R-66, build provenance: a content version's page says where it came from and what its newest Publish was made from; R-14 gains a page for one snapshot (Git Issue #58).
- 2026-12-30 — George Dzavashvili — R-54's note says an entry that names a person shows their email, and the requirement range reads R-01 to R-65 (Git Issue #200).
- 2026-12-30 — George Dzavashvili — R-65 after the product owner's decisions of 30 Dec 2026 (Git Issue #62, `specs/197-review-assignments-slice2`): a finished assignment is not cancelled, what changed since its review can be assigned and says so, and an item can be left half answered.
- 2026-12-30 — George Dzavashvili — Merge of `develop` (Git Issues #200 and #62, slice 2) into build provenance (Git Issue #58): the requirement range reads R-01 to R-66.
- 2026-12-31 — George Dzavashvili — R-20 also covers playing a language's game with the library as it is now, before Publish (Git Issue #57, the library half).

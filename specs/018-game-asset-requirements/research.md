# Research: Game asset requirements (front end)

Decisions behind [spec.md](spec.md), each settled while CLT-129 was built (2026-11-12 to 2026-11-18) and kept as built.
"Finding N" is from the overseer's review (2026-11-16); "#N" and "N…" from the Fable assessment (2026-11-17).

## R1 · Three pages under Content versions (PIN #20)

- **Decision**: `/inventory/requirements` (results), `…/:engine/versions` and `…/:engine/edit` (admins), `?book=` for a
  book's list; one lazy section (`loadRequirements`); an "Asset requirements" button on Content versions.
- **Rationale**: CLT-132's game screen doesn't exist yet; Content versions is where games and books already are.

## R2 · Modelled on the schema builder (spec 013, D3)

- **Decision**: the same split as the schema builder: a builder that saves versions with `baseRevision`, a versions
  page with activation behind a confirmation, and a dry run that stores nothing.
- **Rationale**: D3 asks for "a screen like the schema builder"; editors already know it.

## R3 · What the builder starts from (finding 5)

- **Decision**: the latest saved version, or `?from=N`; it says which, whether it is active and the latest, and links
  to the active one. A save always sends the latest revision as `baseRevision`, whatever the form started from.
- **Rationale**: the first version of the builder started from the newest version without saying so, even an unapproved ZIP version, so
  an admin could save on top of it unknowingly.

## R4 · Number fields stay strings until sent (finding 10)

- **Decision**: a rule draft keeps every field as typed; `draftProblems` says which number fields can't be sent, the
  error shows under the field, and dry run, save and download wait.
- **Rationale**: an emptied minimum count was sent as 0.

## R5 · The unsaved-edits guard

- **Decision**: the page's own links ask before discarding, and `beforeunload` warns on close and reload.
- **Rationale**: the app's router can't block the side menu (the schema builder has the same limit), so the guard
  covers what it can.

## R6 · The results page follows the header's language (N8)

- **Decision**: `?language=` if given, else the header's language (`useCurrentLanguage`), else the first language
  offered; while the header's language loads, the page waits.
- **Rationale**: the Library follows the header; a separate default (English) confused the two.

## R7 · Only uploaded books are offered (N7)

- **Decision**: the book picker lists the inventory's core items, once per book, by title. A `?book=` outside them shows
  as "(not uploaded)".
- **Rationale**: the API checks only books with a `cores` row, which comes from a book's first upload; reserved slugs
  gave "Unknown book", shown as "no list yet". The inventory already has every uploaded book with its title, so no new
  call is needed.

## R8 · "No list" is a note, errors are errors (finding 15)

- **Decision**: the API's `no-requirements` answer shows a note; any error shows the API's message.
- **Rationale**: the page used to show "no list yet" for every 404, including unknown books and languages.

## R9 · "Replaces" or "added" (#15)

- **Decision**: a book's rule reads "Book: replaces the game's rule" or "Book: added".
- **Rationale**: a book rule with a game rule's key changes what the game asks for that book; the results must say so.

## R10 · ZIP versions that wait (finding 9; PIN #22)

- **Decision**: the upload card says what became of the ZIP's file; the versions and results pages name the newest
  version from a ZIP that is newer than the active one (or any, when none is active).
- **Rationale**: nobody was shown the outcome of a ZIP import, so a developer's list could wait forever unnoticed.

## R11 · A note, not just a toast

- **Decision**: the upload card keeps a note under its button until its next upload; the toast stays as it was.
- **Rationale**: a toast shows for 2.6 seconds, too short to read why a file was refused.

## R12 · The upload feature links by path

- **Decision**: `requirementVersionsLink` in `uploadRules.ts` writes out the requirements route.
- **Rationale**: features may not import each other's internals (Principle II), and other features already link by
  path (`/languages`, `/publish`).

## R13 · Decoders accept an older API

- **Decision**: a missing `requirements` in an upload answer is null; missing `allMustPass`, `replaces`, `note` and
  `measured` read as false, false, null and null. Unknown enum values are refused.
- **Rationale**: the front end may meet an API from before a field existed; it must never accept a value it can't show.

## R14 · The mock mirrors the API's rules, not its library

- **Decision**: the mock keeps versions, activation and the log, merges a book's list, answers `no-requirements` and
  refuses unknown languages and books; its check reports 0 matching items (PIN).
- **Rationale**: page specs need the API's behaviour; counting the mock library is a later improvement.

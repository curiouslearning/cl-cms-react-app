# Research: Activity library page

## R1. Where the page lives and how it is reached

- **Decision**: `/activity-library`, "Activity library", first item of the "Games" group, every role.
- **Rationale**: the issue's "everyone signed in can see it"; the page is the overview of the games, so it leads the
  group. One label drives menu, breadcrumb and heading (`NAV_ITEMS`).
- **Alternatives**: under `/inventory` (rejected: the issue wants a menu entry, and Content versions is an editing
  page); last in the group (rejected: it is the overview).

## R2. Tree and detail layout

- **Decision**: `ListDetailLayout` with the tree as the list and the detail in the panel; the panel is given more
  width than the list through the layout's `sx` (the check table needs it). The pick is in the address
  (`?engine=&book=&language=`), written with `replace` so Back leaves the page rather than walking picks.
- **Rationale**: the shared building block (AGENTS.md §3) and the pattern of the Library page; an address that
  reopens the same node.
- **Alternatives**: an ARIA `tree` widget (rejected: needs roving focus and arrow keys for little gain; nested lists
  of links are fully keyboard-usable and read well); separate routes per node (rejected: more routes in a shared file).

## R3. Requirements: what the page takes over

- **Decision**: show the list in force (source label, revision, rule count) for the engine and each book, and the
  library check per language tier, with a link to the existing requirement versions screen. No editing.
- **Rationale**: the API returns exactly these (`requirements`, `library`); the page is read-only by the issue;
  deleting or moving the editing screens is #75.

## R4. Reusing the check decoder and view

- **Decision**: reuse the `LanguageAppAssetCheck` type and export the existing app-check decoder from
  `http/requirements.ts`; write the check table in the new feature.
- **Rationale**: the API's `ActivityLangDetail.library` is the same `AppAssetCheck` schema as
  `GET /api/languages/{code}/assets`; the view can't import `requirements` internals (Principle II), and that feature
  is to be retired.

## R5. The mock

- **Decision**: `mock/activityLibrary.ts` builds the tree from `db.engineSlugs`, `db.engines`, `db.cores` and
  `db.items`; the requirement lists come from the requirements mock (which keeps them), through a small reader it now
  exposes; the app from `buildLanguageApps`; the check reuses the requirements mock's check (0 matching items).
- **Order**: engines by title, books by title, languages by display name (code when unknown), as the API.
- **404s**: unknown engine (no record, no reserved slug, no upload); a language tier with no version.
- **Settings `userType`**: the mock's engines have none; the mock answers `child` (the API's default).

## R6. Unknown values

- **Decision**: app problems decode with the language-apps decoder's open union (an unknown code becomes `other`);
  the page shows problems through a short generic sentence per code.

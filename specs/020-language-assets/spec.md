# Feature Specification: Language assets page (a language's asset set, its apps' checks and its download size)

**Feature Branch**: `clt-130` (from `main` at `f64206b`)

**Created**: 2026-11-23

**Status**: Draft

**Jira**: [CLT-130](https://curiouslearning.atlassian.net/browse/CLT-130) ("F25 · Language-asset set per language in
the v2 language file + cross-check before Publish")

**Input**: CLT-130, and the code built with Bernhard on this branch (2026-11-23), before this spec. **This spec
describes exactly what that code does.** Open product questions keep the code's current answer and are marked PIN (the
contract's [Open questions](contracts/language-asset-sets-contract.md#9-open-questions-pin)). The API is spec
`033-language-asset-sets` in `cl-cms-express-api`; both share
[contracts/language-asset-sets-contract.md](contracts/language-asset-sets-contract.md).

## Overview

The API works out each language's asset set, checks each published app against its requirements list, and estimates
the download. The ticket asks for that check on the language Apps tab (CLT-214) and in the Publish preview (CLT-220),
which don't exist yet. Until they do, the CMS shows it on a **Language assets** page next to the asset requirements
pages (PIN P5).

## Scope

In this repository:

- `src/features/requirements/components/LanguageAssetsPage.tsx` and its route `/inventory/requirements/language-assets`
  (loaded on first visit, in the requirements chunk); a "Language assets" link on the Asset requirements page.
- The API client: `CmsApi.requirements.languageAssets(language)` over HTTP and in the mock; the types.
- The page in the app-wide accessibility test; `CHANGELOG.md`; `test-plan.md`.

Out of scope: the contract's [section 11](contracts/language-asset-sets-contract.md#11-out-of-scope); the language
Apps tab and the Publish preview themselves.

## Ticket requirements mapping

| CLT-130 | Where |
|---|---|
| AC3: problems appear in the Publish preview (CLT-220) and on the language Apps tab (CLT-214) | Those screens don't exist; this page shows the same data for now (PIN P5); US1 |
| AC5: a download-size estimate per language | US1 (the Download size card) |
| "Frontend: asset check column + size estimate" (Getting started, step 5) | US1 (a card per app instead of a column, because there's no Apps tab to add a column to) |
| AC1, AC2, AC4, AC6 | The API (spec 033) |

## Clarifications

### Session 2026-11-23 (with Bernhard, while CLT-130 was built)

- Q: Where does the check show? → A: A new page next to CLT-129's requirements pages, following the header's language
  (P5).
- Q: Does the page say whether the language is published? → A: Yes (review finding #8).
- Q: Several "Show 2" toggles on one page? → A: Each is named after its rule for screen readers (review finding #13).
- Q: Right-to-left item text? → A: Shown in the language's own direction, as the library does (review finding #12).
- Q: Moving between the two pages? → A: Both links keep the picked language (review finding #15).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a language's asset set, its apps' checks and its download size (Priority: P1)

An editor opens Language assets, picks a language, and sees whether Publish ships it, what its download would be, what
each published app still lacks, and every asset with its size.

**Why this priority**: it is the screen the ticket asks for, until CLT-214 and CLT-220 exist.

**Independent Test**: page specs with a stubbed API answer; the HTTP client's spec; an axe check in the page spec and
in the app-wide list.

**Acceptance Scenarios**:

1. **Given** English with 3 assets, 1,300 known bytes and 1 unknown size, **When** the page opens with
   `?language=en`, **Then** it says "3 assets, about 1.3 KB to download", that 1 asset has no known size yet, and what
   the estimate leaves out.
2. **Given** English is published, **When** the page opens, **Then** it says "Publish ships this language: its file
   lists this set."; **given** it isn't, it says Publish doesn't ship it now.
3. **Given** Feed The Monster's check is blocking with one failing letter, **When** its card shows, **Then** it gives
   the status, the app id and a rules table (rule, type, needed, matching, passing, short, status), and a toggle named
   "Show 1 failing item: Letters with their sounds" opens the item with its key and "no recording (blocking)".
4. **Given** a failing item, **When** it shows, **Then** its text is in the language's own direction (`bdi`, `dir=auto`,
   `lang`).
5. **Given** an app whose check couldn't run, **When** its card shows, **Then** it says "The check couldn't run" with the
   reason; **given** an app with no list in use, it says so: for a book app, that neither the game nor the book has one.
6. **Given** the set, **When** the page shows, **Then** "Assets (3)" lists each key, its type and its size ("unknown"
   when not known).
7. **Given** no `?language=`, **When** the page opens, **Then** it asks for the header's language; picking another
   asks for that one.
8. **Given** an unknown language, **When** the page opens, **Then** it shows the API's error.
9. **Given** a language that publishes no app, **When** the page opens, **Then** it says so, with "0 assets, about 0 B
   to download".
10. **Given** any of the above, **When** axe runs, **Then** there are no violations, with the failing items open too.

### User Story 2 - Move between the requirements and the language assets (Priority: P2)

**Acceptance Scenarios**:

1. **Given** the Language assets page with Hindi picked, **When** the editor follows "Asset requirements", **Then** the
   link keeps `?language=hi`; the Asset requirements page's "Language assets" link keeps its language too.

### Edge Cases

- The mock API has no published app: its answer is empty and `published` is false.
- A link naming a language that isn't in the picker still shows it as an option.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The CMS MUST offer a Language assets page at `/inventory/requirements/language-assets`, loaded on first
  visit, for anyone signed in.
- **FR-002**: The page's language MUST be `?language=` when given, else the header's; picking one MUST update the URL.
  Its picker MUST be named apart from the header's "Language" picker ("Language to check", as spec 008 asks).
- **FR-003**: The page MUST say whether Publish ships the language.
- **FR-004**: The page MUST show the estimate: the asset count, the known bytes, how many sizes are unknown, and the note.
- **FR-005**: The page MUST show one card per visible app with its status and id; a notice for `check-failed` and
  `no-requirements`; otherwise a rules table with the failing items behind a toggle named after its rule.
- **FR-006**: Failing item text MUST be shown in the language's own direction.
- **FR-007**: The page MUST list every asset with its key, type and size ("unknown" for `null`).
- **FR-008**: The page MUST say when the language publishes no app.
- **FR-009**: The page MUST show the API's error for an unknown language.
- **FR-010**: The links between Asset requirements and Language assets MUST keep the picked language.
- **FR-011**: `CmsApi.requirements.languageAssets(language)` MUST call `GET /api/languages/{language}/assets` and
  decode the contract's answer strictly; the mock MUST answer an empty, unpublished set (404 for an unknown language).
- **FR-012**: The page MUST pass axe, alone and in the app-wide list.

### Key Entities

`LanguageAssets`, `LanguageAsset`, `LanguageAssetEstimate`, `LanguageAppAssetCheck`, `LanguageAssetRule`
([data-model.md](data-model.md)).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the local API and FTM English, the page shows 89 assets, about 526.5 KB, and FTM's check naming `q`
  and an old test letter, with no console errors.
- **SC-002**: Start-up JS stays within the 150 kB budget (the page is in the requirements chunk).

## Assumptions

- The language Apps tab (CLT-214) and the Publish preview (CLT-220) will reuse the same API answer when they are built.

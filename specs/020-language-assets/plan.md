# Implementation Plan: Language assets page (React)

**Branch**: `clt-130` (from `main` at `f64206b`) | **Date**: 2026-11-23 | **Spec**: [spec.md](spec.md)

**Jira**: [CLT-130](https://curiouslearning.atlassian.net/browse/CLT-130)

**Input**: [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/language-asset-sets-contract.md](contracts/language-asset-sets-contract.md). This plan describes the code
built for CLT-130 before the spec was written; tasks.md records it as delivered (T002).

## Summary

One new page in the requirements feature, `LanguageAssetsPage`, lazy like CLT-129's pages, reading one new client
call, `CmsApi.requirements.languageAssets(language)`. It composes the shared building blocks (`PageHeader`,
`SectionCard`, `Notice`, `Badge`, `Table`, `ContentText`) and the requirements model's labels. No new dependency.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, React Router 7 (library mode); nothing added

**Storage**: none (reads the API)

**Testing**: Jest + React Testing Library + user-event + jest-axe

**Target Platform**: the CMS front end (`cl-cms-react-app`)

**Project Type**: web application (single-page)

**Performance Goals**: start-up JS within 150 kB gzip (137.87 kB after this change; 137.66 before); the page loads
with the requirements chunk

**Constraints**: WCAG 2.2 AA; every colour from the theme; desktop-first layout

**Scale/Scope**: one page, one route, one client call

## Constitution Check

| Principle | Status |
|---|---|
| Spec-driven | DEVIATION: the spec was written from the code (Complexity Tracking) |
| Feature structure | PASS. The page lives in `src/features/requirements/` (with CLT-129's pages) and is exported through its `index.ts`; the route in `src/app/routes.tsx`, lazy in `src/app/pages/lazyPages.ts` |
| Types | PASS. No `any`, no `@ts-ignore`; the HTTP answer is decoded strictly, unions handled exhaustively (`APP_BADGES`) |
| Test-first | PASS. Each piece's specs were seen to fail first; 13 page specs with axe, 3 client specs, the client member count, and the route in `src/app/a11y.spec.tsx` |
| UI | PASS. Shared building blocks; colours from the theme; no utility CSS |
| Accessibility | PASS. Semantic sections named by their headings; toggles named after their rule (`aria-expanded`); content text with `lang` and `dir="auto"`; axe with no violations on the page and in the app-wide list |
| Dependencies | PASS. None added |
| Commits | DEVIATION for T002 (Complexity Tracking) |

## Project Structure

### Documentation (this feature)

```text
specs/020-language-assets/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/language-asset-sets-contract.md   # identical in cl-cms-express-api specs/033
├── tasks.md
├── test-plan.md
└── checklists/requirements.md
```

### Source Code

```text
src/features/requirements/
├── components/LanguageAssetsPage.tsx         # the page: picker, published note, Download size, app cards, assets
├── components/LanguageAssetsPage.spec.tsx    # 13 specs, axe included
├── components/RequirementsPage.tsx           # the "Language assets" link (keeps ?language=)
├── model/requirements.ts                     # LANGUAGE_ASSETS_PATH
└── index.ts                                  # exports LanguageAssetsPage
src/app/routes.tsx, src/app/pages/lazyPages.ts, src/app/a11y.spec.tsx
src/shared/api/CmsApi.ts                      # RequirementsApi.languageAssets
src/shared/api/types.ts                       # LanguageAssets and its parts
src/shared/api/http/requirements.ts (+ .spec.ts), src/shared/api/http/createHttpApi.spec.ts
src/shared/api/mock/requirements.ts           # an empty, unpublished set
CHANGELOG.md
```

## Gaps to close before merge

Open tasks (tasks.md): the independent QA verification (T003) and a security review (T004). The Asset requirements
page's new link has no spec of its own: CLT-129's pages have none yet (its own open task T004).

## Known limitations (not requirements of this spec)

The contract's [section 10](contracts/language-asset-sets-contract.md#10-known-limitations-not-requirements), plus:
the mock's set is always empty, so the page with real data is tried against the API (quickstart.md).

## Complexity Tracking

| Deviation | Why | Simpler alternative rejected because |
|---|---|---|
| The spec follows the code, and T002 is one commit | The code was built first, piece by piece with the product owner, then reviewed; this spec was written from it (as CLT-129 did) | Rebuilding task by task from the spec would redo working, reviewed code for no change in behaviour |

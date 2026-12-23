# Test Plan: Create a language version from the library (web)

**Feature**: `specs/055-language-version-from-library/` | **Branch**: `055-language-version-from-library-web` | **Date**: 2026-12-22
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: check another language's library for a content's references and see what is missing, by type.
- US2: create the draft when nothing is missing and open it; a generated draft named as such.
- US3: the section only for editors on a live version.
- The client call, its decoding and the contract fixtures; the mock and its seed.

### Out of scope

- Choices (another target item for a source item), a partial version, a worklist (#41), an empty journey: not built.
- The API's rules themselves: the API branch's own scenarios.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/apps/versions/LanguageVersionPanel.spec.tsx`, `components/ContentFormPage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/apps/model/languageVersion.spec.ts`, `model/drafts.spec.ts` |
| Client and mock            | Jest                                            | `src/shared/api/http/{dto,apps,createHttpApi}.spec.ts`, `src/test/contractFixtures.spec.ts`, `src/shared/api/mock/{languageVersion,seedApps}.spec.ts` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build                           | `npm run build` (CI's `verify`)                  |
| Manual / exploratory       | Browser (§5)                                    | n/a                                              |

Each rule is tested once, at the lowest layer that can prove it (TESTSPEC section 2.2).

**Environments**: Node 22 (`node:22-bookworm-slim` gate container), jsdom (automated); Chromium in the Browser pane at 360 px and 1024 px (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1 | Given a live version, when checked, then "<filled> of <n> references found" and the missing items by type | `LanguageVersionPanel.spec.tsx` → "checks without storing and lists what the target library lacks, grouped by type, with the focus on the result" | `LanguageVersionPanel.tsx` | ✅ Pass |
| US1 | The summary line, the item lines, the groups and the 50 cap | `languageVersion.spec.ts` → the four blocks | `model/languageVersion.ts` | ✅ Pass |
| US1 | A change of language or name clears the result | `LanguageVersionPanel.spec.tsx` → "clears the result when the language or the name changes" | `LanguageVersionPanel.tsx` | ✅ Pass |
| US1 | No references: "nothing to look up" and "Create draft" | `languageVersion.spec.ts` → "says how many references the target library fills, or that there are none" | `model/languageVersion.ts` | ✅ Pass |
| US1 | Refusals in words, a 422's problems listed | `LanguageVersionPanel.spec.tsx` → "says why a check was refused, with the problems of a 422"; "asks for a language before checking" | `LanguageVersionPanel.tsx` | ✅ Pass |
| US1 | The mock lists what is missing and stores nothing | mock `languageVersion.spec.ts` → "lists what the target library lacks, counted per type, and stores nothing" | `mock/languageVersion.ts` | ✅ Pass |
| US2 | Given a ready check, "Create draft" stores the draft and the page opens it | `LanguageVersionPanel.spec.tsx` → "creates the draft when nothing is missing and hands it to the page"; `ContentFormPage.spec.tsx` → "offers it to editors on a live version, and opens the created draft" | `LanguageVersionPanel.tsx`, `ContentFormPage.tsx` | ✅ Pass |
| US2 | A generated draft is "generated from the library"; the note names no AI client | `drafts.spec.ts` → "says where a draft came from…", "names a pending draft…without assuming an AI client" | `model/drafts.ts` | ✅ Pass |
| US2 | The mock's draft: same-key fill, sounds, dry run, proposed document reused, the target document of that name | mock `languageVersion.spec.ts` → its second and third blocks | `mock/languageVersion.ts` | ✅ Pass |
| US3 | Not for contributors, a draft or a new content | `ContentFormPage.spec.tsx` → "is not offered to contributors, on a draft, or on a new content" | `ContentFormPage.tsx` | ✅ Pass |
| FR-001 | The result decoded field by field; `generated` source | `dto.spec.ts` → "reads a language version…"; `apps.spec.ts` → "asks for a language version with POST …" | `http/dto.ts`, `http/apps.ts` | ✅ Pass |
| FR-002 | Fixtures match the contract snapshot | `contractFixtures.spec.ts` (two new fixtures) | `src/test/contractFixtures.ts` | ✅ Pass |
| FR-003 | The seed shows a ready and a missing check | `seedApps.spec.ts` → "lets a person see a language version…" | `mock/seedApps.ts` | ✅ Pass |
| FR-006 | Accessible: labels, live region, focus, axe | `LanguageVersionPanel.spec.tsx` (axe, focus); `a11y.user.spec.tsx`, `a11y.admin.spec.tsx` (the content page with the section) | `LanguageVersionPanel.tsx` | ✅ Pass |
| FR-006 | No sideways scroll at 360 px and 1024 px | Manual (§5): jsdom has no layout | n/a | ✅ Checked |

## 4. Edge Cases & Negative Tests

- More than 50 missing items: `languageVersion.spec.ts` → "lists at most 50 items and counts the rest".
- A source item no longer in the library: `languageVersion.spec.ts` → "names a missing item … or as gone from the library".
- Same or unknown language, proposed source, no live version, contributor: mock `languageVersion.spec.ts` refusals and editors-only blocks.
- A second press while a request runs: guarded by `inFlight` (as the content form's other actions); not a separate test.

## 5. Manual & Exploratory Checklist

- [X] Mock, user, "FTM references preview" → "English – ready for 3.0.0" at revision 2: Haitian Creole lists the letter c (18) and its sound (4) as missing, 61 of 83 found; Hindi finds 83 of 83, "Create draft" opens the draft with "Draft, not live" and the toast.
- [X] 360 px: the section fits its card (its width equals its content's); the page's own width is unchanged by the section (measured with the section hidden).
- [X] 1024 px: no sideways scroll (document width 1024).
- [X] Browser check (coordinator, mock mode): Haitian Creole 61 of 83 with the missing letter c; Hindi 83 of 83, the draft created and opened read only with "Accept draft"/"Discard draft" and its author line; "This replaces the draft waiting for review" on a second run; no sideways scroll at 1024 px; at 360 px the page's existing 482 px overflow comes from the form, not this section. Fixed after it (T021 to T023, in tests): one row per distinct item ("c, in 18 places"; Haitian Creole 10 pairings in 61 places, Hindi 12 in 83), the created draft's title focused, the name "Hindi – ready for 3.0.0".
- [X] Review (in tests, the mock as above): "Pairings to check (61)" for Haitian Creole; a second Swahili "c" makes the letter and its sound need a choice, with no "Create draft"; a second create warns "This replaces the draft waiting for review, generated from another language’s version by <email>." and the created draft shows "Pairings in this draft".

## 6. Results

### Latest `npm run verify`

Fast mode: no full local run. CI's `verify` on the pull request is the full run. Per-task gates are in each commit body; one whole-suite Jest run during T002 (270 suites, one failure fixed in that task). The review's tasks (T012 to T016) ran the `apps`, `shared/api` and `test` folders with the five whole-tree specs (116 suites, about 4050 tests); two timing-sensitive tests failed once under load and passed alone (named in T012's and T013's bodies).

### Coverage (`npm run test:coverage`)

From CI's `verify` on the pull request.

## 7. Known Gaps & Risks

- The design canvas was not reachable (organisation sign-in): the section's placement, title and words may change.
- The default name changes which target document a version finds: "Hindi – ready for 3.0.0" in Hindi, not the source's name; an editor who wants the source's name types it.
- No picker for choices per missing item or per reference that needs a choice; no "create anyway" for a partial version.
- The pairings shown on the created draft come from the create's answer (navigation state): the draft opened later does not show them, as the API stores none.

## 8. Sign-off

- [ ] Reviewer (independent review of the branch)
- [ ] Person reviewing the pull request

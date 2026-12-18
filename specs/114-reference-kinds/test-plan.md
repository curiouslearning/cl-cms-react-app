# Test Plan: New reference kinds, web half (syllables and sentences)

**Feature**: `specs/114-reference-kinds/` | **Branch**: `114-reference-kinds` | **Date**: 2026-12-17
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the schema builder offers Syllable and Sentence under "Can point at", in canonical order.
- US2: the content form's reference picker offers the content language's syllables and sentences, writes
  `{ type, id }`, plays recorded ones, flags unknown ones, shows them read-only.
- US3: outdated references and usage lists name the new kinds; a referenced syllable or sentence cannot be deleted
  (mock, following the API's spec 114).
- The mock: `cms-syllable` / `cms-sentence` byte for byte, resolution, outdated flags, usages, 409 `REFERENCED`.

### Out of scope

- UI text as a reference kind (decided out of scope in the API's spec 114).
- The API's own behaviour (public audio routes, asset sets, MCP): tested in the API repo.
- End-to-end runs against a live API (none allowed on this branch; the test server is used as production).

## 2. Test Approach

| Level                 | Tooling                                   | Location |
| --------------------- | ----------------------------------------- | -------- |
| Behavior (components) | Jest + React Testing Library + user-event | `NodeEditor.spec.tsx`, `CmsRefField.spec.tsx`, `cmsOptions.spec.tsx`, `ContentVersionStatus.spec.tsx`, `usage-list.spec.tsx` |
| Domain logic          | Jest (pure model functions)               | `cmsRefs.spec.ts`, `cmsSources.spec.ts`, `contentFlags.spec.ts` |
| Mock API              | Jest                                      | `mock/schema/compile.spec.ts`, `mock/schema/references.spec.ts`, `mock/usages.spec.ts` |
| HTTP client, contract | Jest over `fakeFetch`, Ajv snapshot check | `http/apps.spec.ts`, `src/test/contractFixtures.spec.ts` |
| Static analysis       | `tsc -b` (strict), oxlint                 | `npm run typecheck`, `npm run lint` |
| Build                 | Vite production build, size gate          | `npm run build`, `npm run size` |

**Environments**: Node 22 in the gate container (`node:22-bookworm-slim`, arm64), jsdom (automated).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | AS1: "Can point at" offers Grapheme, Word, Sound, Syllable, Sentence in order | `NodeEditor.spec.tsx` → "offers syllables and sentences after the other kinds, in canonical order (Git Issue 114)" | `NodeEditor.tsx` | ✅ Pass |
| US1 | AS2: ticking Sentence and unticking Grapheme gives `to: ["sentence"]` | same test | `NodeEditor.tsx`, `inputs.tsx` | ✅ Pass |
| US1 | AS3: the type select reads "Reference (grapheme, word, sound, syllable, sentence)" | `NodeEditor.spec.tsx` → "offers every type except the imported fragment" | `definition/nodes.ts` | ✅ Pass |
| US1 | AS4: the public schema holds `cms-sentence` exactly as the API | `compile.spec.ts` → "emits cms-syllable and cms-sentence exactly as the API, after cms-grapheme-sound (Git Issue 114)" | `mock/schema/compile.ts`, `cmsDefs.ts` | ✅ Pass |
| US2 | AS1: syllables and sentences grouped, by text, nothing else | `CmsRefField.spec.tsx` → "offers the language’s syllables and sentences in two groups…"; `cmsRefs.spec.ts` → "offers syllables and sentences by text…" | `CmsRefField.tsx`, `cmsRefs.ts` | ✅ Pass |
| US2 | AS2: choosing a sentence writes `{ type: "sentence", id }` and shows its text | `CmsRefField.spec.tsx` → same test | `CmsRefField.tsx` | ✅ Pass |
| US2 | AS3: a recorded syllable plays; an unrecorded one has no Play | `CmsRefField.spec.tsx` → "offers Play for a chosen syllable with a recording" and the first test (no Play); `cmsOptions.spec.tsx` → "gives a recorded syllable the CMS’s own audio address as its preview" | `cmsOptions.tsx` | ✅ Pass |
| US2 | AS4: an unknown stored sentence shows "Unknown sentence <id>" and is flagged | `CmsRefField.spec.tsx` → "flags a stored sentence the language doesn’t have, and shows a stored syllable read-only" | `CmsRefField.tsx` | ✅ Pass |
| US2 | AS5: read-only shows a stored syllable's text | same test | `CmsRefField.tsx` | ✅ Pass |
| US2 | AS6: a grapheme-only schema requests no syllables or sentences | `cmsOptions.spec.tsx` → "asks for neither list when no reference allows them"; "loads the language’s syllables and sentences once…" (once, and no graphemes or words) | `cmsOptions.tsx` | ✅ Pass |
| US3 | AS1: an outdated sentence reference is listed as a sentence | `ContentVersionStatus.spec.tsx` → "lists an outdated sentence reference as a sentence (Git Issue 114)"; `http/apps.spec.ts` → "reads an outdated syllable or sentence reference (Git Issue 114)"; `contractFixtures.spec.ts` → "outdatedSentenceContentJson is a valid AppContent" | `contentFlags.ts`, `schemaDto.ts` | ✅ Pass |
| US3 | AS2: "Used by" names the app; the usage list says "(the syllable)" | `usages.spec.ts` → "lists a syllable’s and a sentence’s usages…" (library `usedBy`, `usages`); `usage-list.spec.tsx` → "names a syllable’s and a sentence’s references (Git Issue 114)" | `mock/library.ts`, `mock/phrases.ts`, `usage-list.tsx` | ✅ Pass |
| US3 | AS3: deleting a referenced syllable is refused, nothing deleted | `usages.spec.ts` → same test (409 `REFERENCED`, count 1, still listed; deletes after the content goes) | `mock/phrases.ts` | ✅ Pass (the library's referenced notice is the existing generic one, already covered by `AssetActions` specs) |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Missing and other-language syllable or sentence on save | `references.spec.ts` → "refuses a missing one and one of another language" | ✅ |
| Changed sentence text, recording added to a syllable → outdated `changed` | `references.spec.ts` → "flags a changed sentence as outdated, and a recording added to a syllable" | ✅ |
| Unknown kind (`ui_text`) in `x-cms-ref` ignored; mixed kinds in canonical order | `cmsRefs.spec.ts` → "reads a field’s kinds in canonical order…" | ✅ |
| Existing schemas compile as before (four reserved definitions unchanged) | `compile.spec.ts` → "emits the reserved cms-* definitions exactly as contract §5.3…" | ✅ |
| Accessibility with the new groups open | `CmsRefField.spec.tsx` → "has no accessibility violations, with the syllables and sentences open" | ✅ |
| A language with no syllables or sentences: "No options", nothing written (review) | `CmsRefField.spec.tsx` → "shows "No options" for a language with no syllables or sentences, and writes nothing (review of #114)" | ✅ |
| A failed syllables or sentences list: the error note, Retry loads it (review) | `cmsOptions.spec.tsx` → "says when the %s list can’t be loaded, and Retry loads it (review of #114)" (both lists) | ✅ |
| A references-only form's error note promises no free text (review) | `cmsOptions.spec.tsx` → "promises no free text when only reference fields wait for the lists…" | ✅ |
| The mock's builder and `REFERENCED` messages are the API's (review) | `checks.spec.ts` → "words a reference’s kinds problems as the API does (review of #114)"; `usages.spec.ts` (all five kinds) | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] In mock mode, add a reference field allowing Sentence in the builder, save, create a content and pick a sentence
  (not run on this branch: no screen beyond the existing picker and checkboxes changed; jsdom covers the behaviour).
- [ ] After API #134 is released, the same against the test environment (only with a person's approval).

## 6. Results

### Latest `npm run verify` (`CI=true`, at `ffdb859` after the review's fixes, gate container; before them at `1c016f1`, 5700 tests)

| Gate      | Result | Notes |
| --------- | ------ | ----- |
| lint      | ✅ | 0 warnings, 0 errors |
| typecheck | ✅ | |
| test      | ✅ 5705/5705 tests, 250 suites | |
| build     | ✅ | |
| size      | ✅ 138.40 kB gzip initial JS | budget 150 kB |

### Coverage (`npm run test:coverage`)

| Scope     | Statements | Branches | Functions | Lines |
| --------- | ---------- | -------- | --------- | ----- |
| All files | 94.39% | 87.36% | 96.79% | 96.15% |

Tests added: 22 blocks and 1 fixture (24 tests; the independent review's fixes 4 blocks, 5 tests); removed: none.

## 7. Known Gaps & Risks

- Release order: the released API refuses the new kinds, so the API's half (#134) must be released before this one.
- The mock's language asset set stays empty, so R-28's new members are checked only in the API (recorded in the
  TESTSPEC's R-28 row).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-17 | Ready for the independent review |

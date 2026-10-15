# Implementation Plan: Graphemes and Words

**Branch**: `007-graphemes-words` (from `006-circleci`) | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/007-graphemes-words/spec.md`

## Summary

A language picker in the signed-in header sets one language for the whole app (remembered per browser, English by
default). Two new lazy-loaded sections use it: **Graphemes** (list, detail form with image, and a Sounds section with
phonemes and audio) and **Words** (list, detail form with audio and a keyboard-operable segment builder with
auto-fill). Both API implementations gain the contract's `graphemes`, `phonemes` and `words` namespaces: the in-memory
mock (with the contract's rules and an English a–z seed) and the HTTP client (hand-written decoders, contract tests
against the fake server). Design decisions are in [research.md](./research.md); types and API members in
[data-model.md](./data-model.md).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict, constitution I flags), React 19

**Primary Dependencies**: existing only: MUI 9 (`@mui/material`, `@mui/icons-material`), React Router 7 (declarative).
**No new dependency.**

**Storage**: `localStorage` for the chosen language (guarded); server via the contract; mock in memory.

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`, the `fakeFetch` contract helper.

**Target Platform**: evergreen desktop browsers (as before).

**Project Type**: single-page web app (`src/`).

**Performance Goals**: start-up JS stays ≤ 150 kB gzip (currently 134.5 kB); the new sections are lazy chunks; the
picker lives in the already-lazy signed-in shell.

**Constraints**: the contract is fixed (change only via the orchestrator); every task commit passes `npm run verify`.

**Scale/Scope**: about 90 graphemes and 60 words per language (the FTM data); lists are rendered without paging.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | No `any`, no new casts beyond justified ones; DTOs decoded by hand-written decoders; unions handled exhaustively. ✅ |
| II. Feature-driven | New features `src/features/current-language/`, `src/features/graphemes/`, `src/features/words/`, each with an `index.ts`; cross-feature use only through it (`architecture.spec.ts` enforces). Shared file control in `src/shared/ui/media-file.tsx` and rules in `src/shared/lib/media.ts` (two consumers). Pure logic in `model/`. ✅ |
| III. Colocated specs, test first | Every task writes its `*.spec.ts(x)` cases first, test names follow the acceptance scenarios; network mocked at the API seam (mock API or `fakeFetch`). ✅ |
| IV. Green build | `npm run verify` before each commit. ✅ |
| V. MUI + theme | MUI components through the existing `shared/ui` wrappers; icons per icon; colors from the theme. ✅ |
| VI. Accessibility | Labelled picker, keyboard-operable segment builder (buttons, no drag and drop), named file controls; `a11y.spec.tsx` covers each new route for each role whose screen differs. ✅ |
| VII. Simplicity & performance | No state library (a context); sections lazy with `LoadState` and the section error boundary; prefetch targets for the two sections; start-up graph unchanged. ✅ |
| VIII. Spec-driven | spec → plan → tasks committed before code; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

Re-checked after design: no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/007-graphemes-words/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/graphemes-words-contract.md   # verbatim copy of the cross-project contract v1
├── checklists/requirements.md
├── tasks.md
└── test-plan.md                            # last task
```

### Source Code

```text
src/
├── app/
│   ├── layout/AppLayout.tsx          # + <LanguageSelector/> in the header's right-hand Stack
│   ├── layout/SignedInShell.tsx      # + <CurrentLanguageProvider>
│   ├── routes.tsx                    # + /graphemes, /graphemes/new, /graphemes/:id, /words, /words/new, /words/:id
│   ├── pages/lazyPages.ts            # + Grapheme*/Word* lazy pages
│   ├── pages/sectionLoaders.ts       # + loadGraphemes, loadWords
│   └── a11y.spec.tsx                 # + the new routes
├── build/prefetchManifest.ts         # + '/graphemes', '/words'
├── features/
│   ├── auth/model/permissions.ts     # + nav items "Graphemes", "Words"
│   ├── current-language/
│   │   ├── components/CurrentLanguageProvider.tsx, current-language-context.ts, LanguageSelector.tsx
│   │   ├── model/currentLanguage.ts  # default rule + guarded storage
│   │   └── index.ts
│   ├── graphemes/
│   │   ├── components/GraphemeListPage.tsx, GraphemeDetailPage.tsx, GraphemeForm.tsx, GraphemeImage.tsx,
│   │   │   SoundsSection.tsx, AddSoundForm.tsx
│   │   ├── model/graphemeRules.ts
│   │   └── index.ts
│   └── words/
│       ├── components/WordListPage.tsx, WordDetailPage.tsx, WordForm.tsx, SegmentBuilder.tsx, WordAudio.tsx
│       ├── model/segments.ts
│       └── index.ts
└── shared/
    ├── api/types.ts, CmsApi.ts       # + lexicon types and the graphemes/phonemes/words namespaces
    ├── api/http/transport.ts         # + PUT
    ├── api/http/dto.ts               # + phoneme, sound, grapheme, word decoders
    ├── api/http/graphemes.ts, phonemes.ts, words.ts (+ specs), createHttpApi.ts
    ├── api/mock/db.ts, seed.ts, lexicon.ts (+ spec), catalog.ts (language delete guard), createMockApi.ts
    ├── lib/media.ts                  # file rules, playAudio
    └── ui/media-file.tsx             # image preview / play + upload, replace, remove
```

**Structure Decision**: the existing single-project layout. Three new features as above; two shared modules with two
consumers each.

## Delivery order

1. API: types and interfaces with the mock (seed, rules) and temporary HTTP stubs; then the real HTTP namespaces.
2. Shared media rules and file control.
3. US1: current language (provider, picker, header).
4. US2: graphemes list → detail form → image.
5. US3: sounds section.
6. US4: segment model → words list → word form with segment builder → word audio.
7. Accessibility checks on the new routes; README; test plan; changelog.

## Complexity Tracking

None.

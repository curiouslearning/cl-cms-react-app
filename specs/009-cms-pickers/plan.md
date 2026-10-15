# Implementation Plan: CMS Pickers in the Content Form

**Branch**: `009-cms-pickers` (from `008-app-management` at ccc4595) | **Date**: 2026-10-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-cms-pickers/spec.md`

## Summary

String fields of an app's schema annotated with `x-cms-source` (contract v3 §5) become pickers in the content form's
Form tab: an MUI Autocomplete with free text, offering the content language's CMS graphemes and/or words (two labelled
groups when both apply), or, for `"audio"`, the grapheme sounds and words that have a public recording, writing the
recording's `publicAudioUrl` and letting the editor play it. A value the language doesn't have shows a non-blocking
"Not in CMS" hint. The options are loaded once per language by a provider around the form and shared by every field
through context; changing the content language reloads them. Contributors see plain read-only text. Both Ajv
validators register `x-cms-source` as an annotation. The API types, HTTP decoders and mock gain `publicAudioUrl` on
sounds and words (tolerated when absent, research R4). Decisions: [research.md](./research.md); shapes:
[data-model.md](./data-model.md); manual runs: [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict, constitution I flags), React 19

**Primary Dependencies**: MUI 9 (`@mui/material` Autocomplete: already a dependency), react-jsonschema-form 6.11 and
Ajv 8.20 (spec 008). **No new dependency.**

**Storage**: none new; options are cached in memory per editor (per content page visit).

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`, the `fakeFetch` contract helper, the mock
API (`createMockApi`) behind `TestProviders`.

**Target Platform**: evergreen desktop browsers.

**Project Type**: single-page web app (`src/`).

**Performance Goals**: spec 008's timings for a full FTM document hold (the 150- and 600-level DocumentForm cases);
at most one graphemes and one words request per language per page; options built once per language and source
combination, never per field (research R2). Start-up JS unchanged (135.7 kB of 150 kB): the pickers live in the lazy
`editor` chunk.

**Constraints**: contract v3 §5 is fixed; the API's `publicAudioUrl` and public audio routes are built in parallel
(cl-cms-express-api 011); FTM schema 2.1.0 was released during the work and re-synced into the seed (T012, research R7). Every task commit passes `npm run verify`.

**Scale/Scope**: ~100 graphemes and words per language; hundreds of annotated fields in a full FTM document (only the
opened puzzles' fields are mounted).

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | Schema values are `unknown`, narrowed by guards (`cmsSourcesOf`); the options state is a discriminated union handled exhaustively; rjsf's `WidgetProps` typed; no `any`, no casts without comment. ✅ |
| II. Feature-driven | Pure picker model in `src/features/apps/model/cmsSources.ts` (no React); widget and provider in `src/features/apps/editor/` (the lazy chunk); API changes in `src/shared/api`. No cross-feature deep imports. ✅ |
| III. Colocated specs, test first | Each task writes its `it(...)` cases (named after the spec's scenarios) first; network mocked at the API seam (mock API, `fakeFetch`); `HTMLMediaElement.play` stubbed at the edge. ✅ |
| IV. Green build | `npm run verify` before each commit (exit code checked). ✅ |
| V. MUI + theme | MUI `Autocomplete`, `TextField`, `FormHelperText`, `IconButton`, icons per icon; colors from the theme. ✅ |
| VI. Accessibility | Comboboxes named by the schema title, help and hint via `aria-describedby`, groups labelled, keyboard choose (arrows + Enter), a named Play button; axe with the list closed and open; no focusable content inside options (research R5). ✅ |
| VII. Simplicity & performance | No state library; one provider + context; options built once per language and source set; no new lazy boundary (inside the editor's). Memoisation only where R2 needs identity (the catalog). ✅ |
| VIII. Spec-driven | spec → plan → tasks committed before code; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

Re-checked after design: no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/009-cms-pickers/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/app-management-contract.md   # verbatim copy of docs/app-management/contract.md (draft v3)
├── checklists/requirements.md
├── tasks.md
└── test-plan.md                            # last task
```

### Source Code

```text
src/
├── test/ftmSchemaWithSources.ts          # the seeded 2.1.0 schema for tests, + withoutSources (R7, T012)
├── features/apps/
│   ├── model/cmsSources.ts (+ spec)      # sources, catalog, matching (pure)
│   ├── components/ContentFormPage.tsx    # passes the content language to the editor
│   └── editor/
│       ├── schemaTools.ts                # + x-cms-source on both Ajv instances (R6)
│       ├── cmsOptions.tsx (+ spec)       # provider + context: load once per language (R2, R8)
│       ├── cmsOptionsContext.ts          # the options state, its context and `useCmsOptions`
│       ├── CmsPickerWidget.tsx (+ spec)  # the TextWidget override (R1, R3, R5)
│       ├── formSettings.ts               # + FORM_WIDGETS
│       ├── DocumentForm.tsx, CollectionField.tsx  # pass the widgets
│       └── DocumentEditor.tsx            # + langCode prop, provider, notes
└── shared/api/
    ├── types.ts                          # + publicAudioUrl on Sound and Word
    ├── http/dto.ts                       # + tolerant publicAudioUrl decoder (R4)
    └── mock/lexicon.ts, apps.ts          # + publicAudioUrl in the mock (public link builder shared with contents)
```

## Cross-project needs

- **cl-cms-express-api (spec 011)**: `publicAudioUrl` on every `Sound` (including the sounds inside word `segments`)
  and on `Word` in all grapheme/word responses (lists, get, create/update, audio upload answers), absolute, `null`
  without audio; the public routes `GET /api/public/graphemes/:gid/sounds/:sid/audio` and
  `GET /api/public/words/:wid/audio` with CORS `*`. The frontend tolerates the field's absence meanwhile (R4).
- **ftm-cms (schema 2.1.0)**: released as commit 702627c9 with the three annotations exactly as contract §5; the mock
  seed is re-synced (T012).

## Complexity Tracking

None.

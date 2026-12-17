# Implementation Plan: New reference kinds, web half (syllables and sentences)

**Branch**: `114-reference-kinds` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

## Summary

`ReferenceKind` gains `syllable` and `sentence` (canonical order, new kinds last). The schema builder's "Can point at"
offers them; the content form's reference picker loads the content language's syllables and sentences when the schema
needs them and offers them in two new groups, with a play button for recorded ones. Outdated references, usages and the
`REFERENCED` refusal already work generically and only need the kind and its names. The mock follows the API's spec
114 (compiler, resolution, usages, delete guard), and the contract snapshot is refreshed from the API's `develop`. No
new library, route or screen.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, MUI 9, rjsf (content form, lazy chunk)
**Data**: `CmsApi.syllables.list` / `CmsApi.sentences.list` and their `audioUrl` (already in the client, HTTP and mock)
**Testing**: Jest + React Testing Library + `jest-axe`: `mock/schema/compile.spec.ts`, `mock/schema/references.spec.ts`,
`mock/phrases.spec.ts`, `mock/library.spec.ts`, `http/apps.spec.ts`, `src/test/contractFixtures.spec.ts`,
`builder/NodeEditor.spec.tsx`, `model/cmsRefs.spec.ts`, `model/cmsSources.spec.ts`, `editor/cmsOptions.spec.tsx`,
`editor/CmsRefField.spec.tsx`, `model/contentFlags.spec.ts`, `src/shared/ui/usage-list.spec.tsx`
**Constraints**: start-up bundle unchanged (all touched UI is in lazy chunks); no issue number written as `#<hex>` in
source (`styling.spec.ts`)
**Scale**: a language has tens of syllables and up to hundreds of sentences; one list request per kind and language

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | Label maps are `Record<ReferenceKind, string>`; switches over kinds stay exhaustive (`never`) |
| II Feature architecture | Changes in `src/features/apps`, `src/shared/api`, `src/shared/ui/usage-list.tsx`; no cross-feature import |
| III Colocated specs, test first | Each task's cases written first and seen failing |
| IV Green build | Fast mode per commit (typecheck, lint, touched specs); one `CI=true npm run verify` at the end |
| V Component-driven UI | The existing picker and `Checks`; no new component |
| VI Accessibility | Groups keep their labelled `role="group"`; play button named "Play <text>"; jest-axe on the picker with the new groups |
| VII Simplicity & performance | Lists loaded only when needed, cached per language with graphemes and words |
| VIII Spec-driven | This folder; one commit per task |
| IX Dependencies | None added |

## Design

- `src/shared/api/types.ts`: `ReferenceKind` and `REFERENCE_KINDS` with the two kinds. The HTTP decoders read
  `REFERENCE_KINDS`, so definitions, outdated references and usages with the new kinds decode.
- Mock (`src/shared/api/mock/`): `schema/cmsDefs.ts` gains `cms-syllable` and `cms-sentence` (from the contract's
  block); `schema/compile.ts` orders reserved definitions as the API (`cms-grapheme-sound` before the two new ones);
  `schema/references.ts` projects and looks up the two kinds; `phrases.ts` answers usages with `usagesOf` and guards
  deletes with `refuseIfReferenced`; `library.ts` gives syllable and sentence entries their target, so `usedBy`,
  `usedByApps` and library usages see them.
- Contract snapshot: `scripts/contract/refresh-schemas.mjs` logic run against the API's `origin/develop`
  `docs/openapi.yaml`; a contract fixture with an outdated `sentence` reference.
- Builder: `NodeEditor.tsx` labels; `definition/nodes.ts` type label.
- Content form: `cmsRefs.ts` (`refOptions` takes the syllables and sentences; groups "Syllables", "Sentences"; preview
  URLs `syllable(id, version)`, `sentence(id, version)`), `cmsSources.ts` (`buildCatalog` passes them; kind order from
  `REFERENCE_KINDS`), `cmsOptions.tsx` (loads `api.syllables.list` / `api.sentences.list` when a reference allows the
  kind), `CmsRefField.tsx` (kind words).
- Names: `contentFlags.ts` `KIND_NAMES`, `usage-list.tsx` `NAMES`.

## Project Structure

```
specs/114-reference-kinds/       spec.md, plan.md, tasks.md, contracts/reference-kinds.md, checklists/, test-plan.md
src/shared/api/types.ts
src/shared/api/mock/{phrases.ts,library.ts,schema/cmsDefs.ts,schema/compile.ts,schema/references.ts}
src/test/{contractFixtures.ts,contract/openapi-schemas.json}
src/features/apps/{builder/NodeEditor.tsx,model/definition/nodes.ts,model/cmsRefs.ts,model/cmsSources.ts,
  model/contentFlags.ts,editor/cmsOptions.tsx,editor/CmsRefField.tsx}
src/shared/ui/usage-list.tsx
```

## Complexity Tracking

None.

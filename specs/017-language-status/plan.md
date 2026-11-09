# Implementation Plan: Language status (front end)

**Branch**: `017-language-status` (from `main`) | **Date**: 2026-11-09 | **Spec**: [spec.md](spec.md)

**Jira**: [CLT-122](https://curiouslearning.atlassian.net/browse/CLT-122)

**Input**: [spec.md](spec.md), [research.md](research.md), [contracts/language-status-contract.md](contracts/language-status-contract.md).

## Summary

Extend the Language type and API client to the contract (status, `allowedTransitions`, script, direction, counts; status
filter; `setStatus`; `seedFromTemplate`), mirrored by the mock. Languages page gets status chips, richer columns and
row actions built from `allowedTransitions`; the form gains script, direction and a seed checkbox; one shared
`usePickableLanguages` hook (and the provider on the same query) removes retired languages from every picker. No new
dependency.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, Vite, Node 22.23.3 in Docker (no host Node).

**Primary Dependencies**: existing MUI (`ToggleButtonGroup`, `Checkbox`), `react-router`; none added.

**Storage**: N/A (the current-language choice stays in `localStorage` as today).

**Testing**: Jest + RTL + `user-event` + `jest-axe`, colocated specs; mock API for page specs; HTTP client against a fake
`fetch` with contract-shaped bodies.

**Constraints**: WCAG 2.2 AA; theme tokens only; per-component MUI imports; features import each other through
`index.ts` only; initial JS at most 150 kB gzip (Languages page is already lazy).

## Constitution Check

| Principle | Status |
| --- | --- |
| I Strict types | OK. `LanguageStatus`, `LanguageScript`, `LanguageDirection` are unions; labels via exhaustive `Record`s; decoders narrow `unknown`. |
| II Feature-driven | OK. Page and form in `features/languages`; the shared hook in `shared/hooks` (imports only `shared/api`); other features import `@/features/current-language` and `@/shared/hooks`. |
| III Colocated tests | OK. One spec per changed unit, red first in each task. |
| IV Green build | OK. `npm run verify` before every commit. |
| V MUI + one theme | OK. No new hex literals; status tones from the theme. |
| VI Accessibility | OK. Toggle group, labelled selects, confirm dialog focus, jest-axe on page and form. |
| VII Simplicity and performance | OK. One list request on the page; client-side chip filter; no state library. |
| VIII Spec-driven | OK. Artifacts committed before T002. |
| IX Dependencies | None. |

## Dependencies (AGENTS.md §2)

None.

## Project Structure

```text
src/shared/api/types.ts                      + LanguageStatus, LanguageScript, LanguageDirection, LanguageCounts, LanguageQuery, SeedResult; Language/LanguageInput extended
src/shared/api/CmsApi.ts                     LanguagesApi: list(query?), create/update input, setStatus, seedFromTemplate
src/shared/api/http/dto.ts, languages.ts     decoders, query string, status + seed calls (+ specs)
src/shared/api/mock/catalog.ts, db.ts, seed  language records (status/script/direction), filter, state machine, seeding, counts, manifest refusal
src/shared/hooks/usePickableLanguages.ts     the one picker selector (+ spec)
src/features/current-language/               provider uses the pickable query; fallback to first pickable
src/features/languages/model/                languageRules (script/direction, labels, seed message), statusFilter
src/features/languages/components/           LanguagesPage (chips, table, note), LanguageStatusFilter, LanguageRowActions, LanguageForm
src/features/manifests/ , apps/ , upload/    pickers switched to the hook; current value kept (D7)
```

## Design

### API client types

```ts
type LanguageStatus = 'draft' | 'active' | 'retired'
type LanguageScript = 'Latin' | 'Bengali' | 'Arabic'
type LanguageDirection = 'ltr' | 'rtl'
interface LanguageCounts { graphemes; phonemes; words; sentences }  // numbers
interface Language { code, displayName, displayNameNative, description, status, allowedTransitions: LanguageStatus[], script, direction, counts }
interface LanguageInput { displayName, displayNameNative, description, script?, direction? }
interface LanguageQuery { status?: readonly LanguageStatus[] }
interface SeedResult { words: number; sentences: number }
// LanguagesApi: list(query?), listWithCounts(), create(input & {code}), update(code, input),
//   setStatus(code, status): Promise<Language>, seedFromTemplate(code): Promise<SeedResult>, remove(code)
```

`LanguageWithCounts` keeps the games counts and extends the new `Language`. `PICKABLE_STATUSES = ['draft','active']`
is exported from `shared/api`.

### Shared picker selector

`usePickableLanguages()` returns the `useAsync` result of `api.languages.list({ status: PICKABLE_STATUSES })`.
`ManifestEditorPage`, `ContentsTable`, `ContentFormPage` and `UploadPage` replace their `list()` call with it (or add the
query in their existing `Promise.all`, using the exported constant). `CurrentLanguageProvider` calls the same query,
so `pickLanguage` only ever sees pickable languages and the fallback is automatic; stored values are never overwritten.

### Languages page

`LanguagesPage` keeps loading `listWithCounts()`. `LanguageStatusFilter` (toggle group) is controlled by a `filter` state
(`'all' | LanguageStatus`); `statusFilter.ts` has the pure count and filter helpers. `LanguageRowActions` renders Edit,
one button per `allowedTransitions` entry (label table keyed by from/to, R5), Delete. Retire goes through `useConfirm`;
any outcome ends in `result.reload()` and `refreshLanguages()`.

### Form

Script and Direction `NativeSelect`s (existing shared component) fed by exported option lists; the seed checkbox is a MUI
`FormControlLabel` + `Checkbox`; `languageRules.ts` gains the option lists and a `seedSummary(result)` message builder.

### Testing approach

Mock-driven page specs; HTTP specs with contract bodies (list with and without `status`, create body incl. script/direction
and no status, PATCH, status POST 200/409/400/404, seed 200/409/404); mock specs for the state machine, seeding idempotency
and counts; provider spec for the fallback; one jest-axe per page state and dialog.

## Complexity Tracking

None.

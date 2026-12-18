# Implementation Plan: Spec documents' numbers at merge, fast mode by default (web half of #137 and #143)

**Branch**: `143-spec-numbers-fast-flow` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

## Summary

Port the API's spec-documents script (its `scripts/spec-docs.ts`, `spec-docs.config.ts`, `specs.ts` at `7af38f2`) to
this repository's layout and documents, wire `npm run specs:check` into CI's `verify` job, and write #137's and #143's
rules in this repository's words. The engine's behaviour, fragment format and messages are the API's, both reviews'
fixes included.

## Technical Context

- TypeScript 6 (strict, `erasableSyntaxOnly`), Node `>=22.18` (type stripping runs the `.ts` files from a `.mjs`
  entry), Jest 30 with `babel-jest`, git. No new dependency (Principle IX).
- Engine: `src/build/specDocs.ts`, no imports; reads through a `RepoReader` (`read`, `list`, `tracked`).
- Settings: `src/build/specDocsConfig.ts`: the four documents, `docs/specs/changes`, the counts document (TESTSPEC),
  section 7 as the dated-entry section, and section 3's 13 count rows (layers, Total, `it.each`). Messages for a
  missing git and an unseen repository.
- Entry: `scripts/specs.mjs`: arguments, the disk and `git ls-files` reader, the base reader (`git show <ref>:<file>`),
  the branch's issue, writing and removing files. `package.json`: `specs:stamp`, `specs:check`.
- CI: a step before `npm run verify` in the `verify` job, as the API's `gates` step.

## Constitution Check

- I (strict types): the engine and settings are type-checked with the app's flags; no `any`. Pass.
- II (feature architecture): `src/build/` is build tooling, imported by no feature and by `scripts/`. Pass.
- III (colocated specs, test-first): `specDocs.spec.ts`, `specDocsConfig.spec.ts` next to their files;
  `specsScript.spec.ts` for the entry; each written and seen red first. Pass.
- IV (green build), VIII (review): reworded in T010, approved by the maintainer on 2026-12-18 (see "Approval").
  Pass.
- V, VI, VII: no UI, no start-up code (`src/build/` is never imported by the app). Pass.
- IX: no dependency. Pass.

## Approval (NON-NEGOTIABLE wording)

Principles IV and VIII (item 2): the new wording was approved by the maintainer on 2026-12-18 and applied in T010.

## Differences from the API version

- Engine in `src/build/` with no imports, entry `scripts/specs.mjs` (Node type stripping) instead of `tsx scripts/*.ts`.
- No section-table writer (`scenarioTables`): no web table fits one file per row with a bare count.
- Counts: section 3's layer table (4 columns: the Where cell is written too) instead of the API's 2-column rows.
- Dated-entry section 7 instead of 42.
- `SpecDocsError` declares its field instead of a parameter property (`erasableSyntaxOnly`).
- The tests are Jest `describe`/`it` cases, not Gherkin.
- #143: no Postgres and no migration rule; the release check is one full local run (`CI=true npm run verify`) plus CI;
  heavy jobs are counted by `cl-cms-gates-web-*` containers next to the API's `cl-cms-gates-pg-*`.

## Project Structure

```text
src/build/specDocs.ts            # engine (no imports)
src/build/specDocs.spec.ts
src/build/specDocsConfig.ts      # this repository's settings
src/build/specDocsConfig.spec.ts
src/build/specsScript.spec.ts    # the entry, spawned in temporary git repositories
scripts/specs.mjs                # npm run specs:stamp / specs:check
docs/specs/changes/README.md
.github/workflows/ci.yml         # verify: the spec-documents step
```

## Complexity Tracking

None.

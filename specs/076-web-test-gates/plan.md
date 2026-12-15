# Implementation Plan: Web test gates and checks

**Branch**: `issue-76` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

## Summary

Add the checks the issue lists to the web gate: an 80% coverage floor run by `npm run verify`, a fixture check
against a committed snapshot of the API contract (v0.4.0), two more architecture rules (with three hooks moved out of
`model/`), four more pages in the focus check and a spec for `UploadPage`; run spec 025's runnable manual checks and
state the web image check count precisely. No product behaviour changes.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, Node 22
**Primary Dependencies**: Jest 30 with `babel-jest`, React Testing Library, Ajv 8 (already a dependency; its 2020-12
build reads OpenAPI 3.1 schemas)
**Testing**: Jest; `npm run verify` (lint, typecheck, test with coverage, build, size)
**Target Platform**: browser SPA; the checks run in Node/jsdom
**Project Type**: web app (single project)
**Constraints**: no new dependency (constitution IX); no workflow change; Jest at two workers locally

## Constitution Check

- II (feature architecture): the new rules test two of its four bullets that had no test; hooks leave `model/` as its
  "no React imports" rule requires. Pass.
- III (behaviour-focused, test-first): each new check is written first and seen red where there is something to
  catch (the threshold and version specs, the architecture rule on the current tree, a broken fixture). The focus and
  Upload page cases cover existing behaviour and may pass on first run; that is recorded, not hidden. Pass.
- IV (green gates): `verify` keeps its five gates in order; gate 3 gains the coverage floor. Pass.
- IX (dependency discipline): no new package. The refresh script borrows the API checkout's own `yaml` package. Pass.

## Decisions

- **D1 Coverage**: `coverageThreshold.global` 80/80/80/80 in `jest.config.js`; `collectCoverageFrom` also drops
  `src/**/test/**` and `src/**/testHosts.tsx`. `verify` runs `npm run test:coverage` instead of `npm test`;
  `src/app/gates.spec.ts` asserts both.
- **D2 Contract snapshot**: `src/test/contract/openapi-schemas.json` = `{ "version": "0.4.0", "source": …,
  "schemas": components.schemas }`. `scripts/contract/refresh-schemas.mjs --api <path>` reads
  `<path>/docs/openapi.yaml` with `<path>/node_modules/yaml` (via `createRequire`) and rewrites the file.
  `src/test/contractFixtures.spec.ts` compiles each named schema with Ajv 2020 (`strict: false`, formats not
  asserted) against the snapshot and validates the matching fixture; one case proves a broken fixture is refused.
  `contractFixtures.ts` exports `CONTRACT_VERSION`; the spec checks it equals the snapshot's version, and the
  comments in `dto.ts` and `createHttpApi.ts` name v0.4.0.
- **D3 Architecture**: two new describe blocks in `src/app/architecture.spec.ts` reuse its `specifiers`/`target`
  helpers: `shared/` → no `src/features/` or `src/app/` target; `src/features/*/model/**` → no `react`, `react-dom`,
  `react-router` (or sub-paths). The three hooks move to `components/` (`useAudioPlayback.ts` with its spec,
  `useFormAction.ts`, and `useScope` split out of `requirements.ts` into `components/useScope.ts`).
- **D4 Focus and Upload**: `PAGES` in `src/app/focus.spec.tsx` gains `/library`, `/ui-text`, `/apps`, `/upload`.
  `src/features/upload/components/UploadPage.spec.tsx` covers load, the five cards, reserve → preselect, and the load
  error. A page that shows a focus ring gap is fixed in the page, not excused.
- **D5 Hand-run checks**: spec 025's checklist, run with `npm run dev` (mock) in the browser pane; results in this
  folder's `manual-checks.md` (summarised in `test-plan.md`) and TESTSPEC §34. `docs/deploy.md`: "25 checks (12 `check(` calls, some in loops)".

## Project Structure

```text
jest.config.js, package.json                       D1
scripts/contract/refresh-schemas.mjs                D2 (new)
src/test/contract/openapi-schemas.json              D2 (new)
src/test/contractFixtures.ts, contractFixtures.spec.ts   D2
src/shared/api/http/dto.ts, createHttpApi.ts        D2 (comments)
src/app/architecture.spec.ts, gates.spec.ts, focus.spec.tsx   D1, D3, D4
src/features/library/{model→components}/useAudioPlayback*, useFormAction.ts   D3
src/features/requirements/components/useScope.ts    D3
src/features/upload/components/UploadPage.spec.tsx  D4
docs/deploy.md, docs/specs/{DEVSPEC,TESTSPEC}.md, CHANGELOG.md, README.md   D5 and living documents
```

## Complexity Tracking

None.

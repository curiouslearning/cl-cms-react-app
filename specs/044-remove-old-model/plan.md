# Implementation Plan: Remove the old Manifests and promote/demote code from the web app

**Branch**: `issue-44` (stacked on `issue-47`) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/044-remove-old-model/spec.md` (Git Issue #44; R-35, R-36, R-37, R-03, R-04, R-20,
R-09, R-33)

## Summary

A deletion. The order keeps every commit green: first the shell's delivery banner and its polling (the only running
old-model code), then the hidden Manifests feature and its wiring, then the client calls the deleted code used
(promote/demote and the channel fields, the old publishing namespace, the manifests namespace with `autoAddManifest`
and `autoAddedTo`), then the wording left behind. The `/manifests/*` redirect to the languages list stays (spec 023,
FR-002). No API change: its old routes and fields stay until #45; the client stops calling and reading them.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, React Router 7 (existing); none added, none removed (`ListAltOutlined` is an icon of
`@mui/icons-material`, still a dependency)

**Storage**: none (the API); the mock in memory

**Testing**: Jest, React Testing Library, `user-event`, `jest-axe`

**Target Platform**: desktop browsers (staff)

**Project Type**: single-page web app

**Constraints**: start-up JavaScript ≤ 150 kB gzip; the start-up graph must stay free of lazy modules

**Scale/Scope**: about 40 files deleted or edited; the Manifests feature's 42 tests and the delivery and channel
specs go with their code

## Research (Phase 0)

- **R1. Order of removal.** Decision: UI first, then the client. Rationale: the UI is what imports the client calls;
  deleting a client namespace first would break the typecheck until the UI goes. Each commit then compiles and passes
  its tests.
- **R2. The API's old fields.** Decision: stop reading them (decoders read named fields only, so `status`, `channel`,
  `autoAddManifest`, `autoAddedTo` in an answer are ignored). Rationale: the API removes them in #45; the web must
  work with both.
- **R3. The mock's internal content state.** Decision: keep `ItemRecord.status` inside the mock (renamed type kept
  local to `mock/`) because the mock's publish preview (spec 021's rule) uses it; it is no longer exposed. Alternative
  rejected: rewriting the mock's publish rule (belongs with #45, which changes the server's rule).
- **R4. The theme's delivery tones.** Decision: keep the status tones in the theme (other components use
  `palette.status`); only the comment naming the banner changes.
- **R5. The `/manifests/*` redirect.** Decision: keep (spec Clarifications).

No `data-model.md` or `contracts/`: nothing is added; the contract (API `docs/openapi.yaml` v0.4.0) is unchanged and
the client simply calls fewer of its routes.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | Types are removed, not loosened; exhaustive switches stay exhaustive. ✅ |
| II. Feature architecture | A whole feature folder goes; `publish/index.ts` exports only the page; no new cross-feature import. ✅ |
| III. Colocated behaviour tests | Removed code takes its specs; new assertions (no polling, no `/manifests` key, no namespaces, new wording) in the specs beside the changed files. ✅ |
| IV. Green build | Fast mode (the user's instruction): lint, typecheck and the touched spec files per commit; `npm run verify` at the branch tip. ✅ |
| V. MUI + theme | No new UI. ✅ |
| VI. Accessibility | `a11y.spec.tsx` keeps every remaining route and dialog; the removed banner leaves no landmark gap. ✅ |
| VII. Simplicity & performance | Less code and one fewer poll on every page; the start-up graph only shrinks. ✅ |
| VIII. Spec-driven | This folder; one commit per task. ✅ |
| IX. Dependencies | None added or removed. ✅ |

**Target folders**: `src/features/manifests/` (deleted), `src/features/publish/`, `src/features/inventory/`,
`src/features/preview/`, `src/features/languages/`, `src/features/tokens/`, `src/app/`, `src/build/`,
`src/shared/api/`, `src/test/`.

## Project Structure

### Documentation (this feature)

```text
specs/044-remove-old-model/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── test-plan.md        # last task
```

**Structure Decision**: existing layout; files only removed or edited.

## Complexity Tracking

No violations.

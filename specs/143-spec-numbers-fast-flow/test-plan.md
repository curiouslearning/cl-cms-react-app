# Test Plan: Spec documents' numbers at merge, fast mode by default

**Feature**: `specs/143-spec-numbers-fast-flow/` | **Branch**: `143-spec-numbers-fast-flow` | **Date**: 2026-12-18
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (T010, the two NON-NEGOTIABLE wordings, awaits a person's approval)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1 to US5 (Git Issue #137): the section 3 counts, fragments, the stamp, two branches merging in turn, CI's check.
- US6 (Git Issue #143): the workflow rules in the constitution, `AGENTS.md`, `CLAUDE.md`, `README.md`,
  `env.README.md`, the tasks template, DEVSPEC and TESTSPEC.

### Out of scope

- Running the CI step on GitHub (nothing is pushed from this branch); `workflows.spec.ts` checks it statically and
  actionlint and zizmor run in CI's `workflows` job.
- Stamping this branch's own fragments: done when the branch is brought up to date for merging.
- Principles IV and VIII (item 2): their wording waits for a person (T010).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Engine | Jest, in-memory repository | `src/build/specDocs.spec.ts` |
| This repository's settings | Jest, in-memory repository and `git ls-files` | `src/build/specDocsConfig.spec.ts` |
| Entry (`scripts/specs.mjs`) | Jest spawning `node` in temporary git repositories | `src/build/specsScript.spec.ts` |
| CI step | Jest over the parsed workflow | `src/app/workflows.spec.ts` |
| Documents | Jest | `src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |

**Environments**: Node 22 in `node:22-bookworm-slim` (arm64, git installed) for the full run; Node 24 on the host for
fast mode.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1-1 | Each layer row, the Total and the `it.each` row | `specDocsConfig.spec.ts` → "writes each layer row of section 3 (its Where cell, spec files, blocks), the Total and the it.each blocks"; "counts in the it.each row only the .each lines the block pattern counts, …" | ✅ Pass |
| US1-2 | A wrong count fails, naming the row and both values | `specDocs.spec.ts` → "fails the check on a wrong written count, naming the row and both values"; `specsScript.spec.ts` → "fails the check on a wrong count" | ✅ Pass |
| US1-3 | A pending TESTSPEC fragment: the counts are not checked | `specDocs.spec.ts` → "does not check the counts while a TESTSPEC fragment is pending" | ✅ Pass |
| US1-4 | Every tracked spec file in exactly one layer | `specDocsConfig.spec.ts` → "puts every spec file git tracks in this repository in exactly one layer" | ✅ Pass |
| US2-1 | A fragment reads as a change of its document by its issue | `specDocs.spec.ts` → "reads a fragment as a change of its document by its issue" | ✅ Pass |
| US2-2 | Malformed fragments fail, naming the file and what to do | `specDocs.spec.ts` → "refuses the malformed fragment %s %j, naming it, and the stamp writes nothing" (8 cases); "refuses a document with CRLF line endings, saying what to do"; `specsScript.spec.ts` → "refuses a malformed fragment and writes nothing" | ✅ Pass |
| US3-1 | Next version, date, line, trace targets; nothing else changes | `specDocs.spec.ts` → "gives a document with one fragment its next version, the date, the line and current trace targets; nothing else changes" | ✅ Pass |
| US3-2 | Two fragments: one version up, lines in issue order | `specDocs.spec.ts` → "makes one version of two fragments for one document, their lines in issue order, before the next section" | ✅ Pass |
| US3-3 | Stamped twice changes nothing; dry run writes nothing | `specDocs.spec.ts` → "changes nothing when stamped a second time"; `specsScript.spec.ts` → "prints what a dry run would change and writes nothing" | ✅ Pass |
| US3-4 | Another issue's fragment refused unless `--all` | `specDocs.spec.ts` → "refuses a fragment of another issue than the branch's, and stamps it when no issue is given (--all)"; `specsScript.spec.ts` → "refuses a fragment of another issue than the branch's, and stamps it with --all" | ✅ Pass |
| US3-5 | Changed counts without a TESTSPEC fragment refused | `specDocs.spec.ts` → "refuses to stamp counts that changed when no TESTSPEC fragment is pending, then writes them with one" | ✅ Pass |
| US4-1 | Two branches merge in turn with no conflict | `specsScript.spec.ts` → "merges with no conflict, each document two versions up with both lines, both section 7 entries and both files counted" | ✅ Pass |
| US5-1 | Into `develop`: `specs:check --base` first | `workflows.spec.ts` → "checks the spec documents in verify before npm run verify: …" | ✅ Pass |
| US5-2 | Into `main` and on a push to `main`: `--require-stamped` | same test; `specDocs.spec.ts` → "refuses every fragment left when stamping is required, the README aside"; `specsScript.spec.ts` → "refuses a fragment that was not stamped" | ✅ Pass |
| US6 | The rules in the documents | Manual (§5): rules in prose; the document tests check their links and paths only | ✅ Reviewed |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A branch under the old rule | `specDocs.spec.ts`, `specsScript.spec.ts` → "passes a branch under the old rule (hand edits, no fragments)" | ✅ |
| Hand edits next to fragments | `specDocs.spec.ts` → "on a branch with fragments, fails on a hand edit of %s"; `specsScript.spec.ts` → Status and change-log cases | ✅ |
| git missing; outside a repository | `specsScript.spec.ts` → "stops saying what to do when git is not on the PATH"; "refuses the check outside a git repository, …"; "refuses the stamp outside a git repository, unless --all" | ✅ |
| Untracked spec file | `specDocs.spec.ts`, `specsScript.spec.ts` → "counts only the files git tracks, …" | ✅ |
| The date in UTC | `specsScript.spec.ts` → "dates the stamp today in UTC in the time zone %s" (GMT-14, GMT+12) | ✅ |
| No issue in the branch name | `specsScript.spec.ts` → "refuses to stamp on a branch whose name gives no issue, unless --all" | ✅ |
| A new top-level `src/` folder with spec files | `specDocsConfig.spec.ts` → the one-layer test fails until it has a layer | ✅ |

## 5. Manual & Exploratory Checklist

- [x] `npm run specs:check` on this branch: "spec documents: ok" (fragments pending, so section 3's numbers wait).
- [x] `npm run specs:stamp -- --dry-run`: would write DEVSPEC and TESTSPEC and remove the three fragments.
- [x] The constitution's Core Principles section is byte for byte `develop`'s (no NON-NEGOTIABLE wording changed).
- [x] `--findRelatedTests` measured (research R2): 78 to 131 of 250 spec files for shared files; own folder 1 to 38.
- [ ] After approval (T010): Principles IV and VIII item 2 reworded as `plan.md` "Pending approval" gives.

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` in the gate container (`node:22-bookworm-slim`, arm64), at `6f74872` (T018):

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | 0 warnings, 0 errors |
| typecheck | ✅ | |
| test | ✅ 5800/5800 tests, 253/253 suites | The first run at `fb4f86d` failed 2 (`styling.spec.ts`: " #137" read as a hex color); fixed by T017 and T018 |
| build | ✅ | |
| size | ✅ 138.40 kB gzip initial JS (budget 150 kB) | 81 chunks, no cycles |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| All files | 94.51% | 87.26% | 96.84% | 96.23% |
| `src/build/` | 100% | 81.95% | 100% | 100% |

## 7. Known Gaps & Risks

- The section 3 grep pattern misses `it.each<…>(` with a `>` in its type argument (8 lines); kept as written so the
  counts stay comparable with earlier ones, and named in TESTSPEC section 3.
- The per-section counts (sections 8 onwards) stay by hand and can drift; `specs:check` does not see them.
- Fast mode ran `src/build` but not `src/app/styling.spec.ts`, which reads every source file; the full run caught it.
  CI on the pull request is where such cross-folder checks run.
- Principles IV and VIII (item 2) win until approved; until then a branch still runs `npm run verify` before the review
  and the push.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |

# CLAUDE.md

Read and follow [AGENTS.md](AGENTS.md) and the [constitution](.specify/memory/constitution.md). The constitution is
authoritative.

`docs/specs/` (`PRD.md`, `DEVSPEC.md`, `UISPEC.md`, `TESTSPEC.md`) is the source of truth for behaviour: read the
relevant sections before a task and update them in the same pull request (AGENTS.md §6).

## Essentials

- Work spec-first with the `/speckit-*` skills in `.claude/skills`: specify → clarify → plan → tasks → analyze → implement.
- You may go straight from tasks to implement without a human review stop. Answer the clarify and analyze questions
  yourself and record them in `spec.md`; stop and ask only on a real product decision. After implementing, an
  independent review of the branch happens before it is pushed and its pull request opened; a person reviews the PR
  before it merges. A person approves each push and each merge into `develop`.
- Each issue names its workflow in the issue body before work starts: the CMS flow (nine steps, ending at the merge into
  `develop`) for code that ships, the exploration workflow for a question. The CMS release workflow takes `develop` into
  `main`, meant once each working day, and starts only when the person asks for it. Details: AGENTS.md §1.
- Cut work branches from `develop` in their own worktree (`<issue number>-<short-name>`); pull requests target
  `develop`, and only `develop` merges into `main`. A pull request merges only when its CI checks are green; CI on the
  pull request is the branch's one full run, and a red check is fixed one commit per failure (stop and tell the person
  after two fix pushes on the same check, or on a flaky or infrastructure failure). Up to five agents at once, one
  test, typecheck, lint or build process each, in the foreground, Jest at two workers (`CI=true npm run verify`;
  `--maxWorkers=2` on a direct `npx jest` run); at most two heavy jobs (full local runs in the gate container,
  `env.README.md` section 5). Details: AGENTS.md §1.
- Make **one commit per task** (`<type>(<feature>): <TaskID> <summary>`), revertable on its own. A branch runs the fast
  checks locally, before each commit (light mode): lint, typecheck, `npm run specs:check`, the touched folders' spec
  files, the contract spec (`src/test/contractFixtures.spec.ts`), the document spec (`src/app/docs.spec.ts`) and, for
  any change under `src/`, the whole-tree source rules (`src/app/styling.spec.ts`, `architecture.spec.ts`,
  `fonts.spec.ts`, `startup.spec.ts`, `indexHtml.spec.ts`), with `Gates (light mode): <what was run>` in the commit
  body. The web has no repository or migration, so no Postgres. CI on the pull request is the full run; `npm run verify`
  (lint, typecheck, test, build and the size gate: a sound chunk graph and at most 150 kB gzip of start-up JS) runs
  there, once locally at release (the release workflow's check step) and in full local mode. Don't squash or rewrite
  task commits before review.
- Load on demand anything the first screen doesn't need (`React.lazy` / `import()`), with a loading state and an error
  boundary at every lazy boundary; `src/app/startup.spec.ts` and `npm run size` guard the start-up bundle.
- When a feature is finished, update the `docs/specs/` documents it affects (one task and commit each: the body and a
  change-log fragment in `docs/specs/changes/`, never the Status line, the change log or section 3's counts by hand),
  update `CHANGELOG.md` and generate `specs/<###-feature>/test-plan.md`. At merge time, after merging `develop`, run
  `npm run specs:stamp` and commit the result as the branch's last commit. Details: AGENTS.md §1 and §6.
- The feature folder takes its GitHub issue's number (`specs/044-…` for issue #44). Small changes (typos, dependency
  patches, config, docs only) need no feature folder. Light mode is the default (targeted checks per commit, no full
  local run at the end of the branch); full local mode only when a person asks for it. Details: AGENTS.md §6.
- Add a library only when it's necessary, and justify it in `plan.md` (AGENTS.md §2).
- Use strict TypeScript, organize code by feature under `src/features/`, write Jest `*.spec.tsx` tests next to the file they test,
  and build UI from MUI with the theme in `src/app/theme.ts` (accessibility checked with `jest-axe`).

## Notes

- Jest transforms with `babel-jest` (`babel.config.cjs`). Vite does not use Babel. Types are checked separately by
  `tsc -b`, which includes the tests through `tsconfig.test.json`.

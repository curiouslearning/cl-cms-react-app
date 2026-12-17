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
  before it merges.
- Each issue names its workflow in the issue body before work starts: the CMS flow (nine steps, ending at the merge into
  `develop`) for code that ships, the exploration workflow for a question. The CMS release workflow takes `develop` into
  `main`, meant once each working day, and starts only when the person asks for it. Details: AGENTS.md §1.
- Cut work branches from `develop` in their own worktree (`<issue number>-<short-name>`); pull requests target
  `develop`, and only `develop` merges into `main`. A pull request merges only when its CI checks are green. At most two
  agents at once, one test, typecheck, lint or build process each, in the foreground, Jest at two workers (`CI=true npm run verify`;
  `--maxWorkers=2` on a direct `npx jest` run). Details:
  AGENTS.md §1.
- Make **one commit per task** (`<type>(<feature>): <TaskID> <summary>`), revertable on its own, and run
  `npm run verify` before each one, fast mode excepted (lint, typecheck, test, build and the size gate: a sound chunk graph and at most
  150 kB gzip of start-up JS). Don't squash or rewrite task commits before review.
- Load on demand anything the first screen doesn't need (`React.lazy` / `import()`), with a loading state and an error
  boundary at every lazy boundary; `src/app/startup.spec.ts` and `npm run size` guard the start-up bundle.
- When a feature is finished, update the `docs/specs/` documents it affects (one task and commit each), update
  `CHANGELOG.md` and generate `specs/<###-feature>/test-plan.md`.
- The feature folder takes its GitHub issue's number (`specs/044-…` for issue #44). Small changes (typos, dependency
  patches, config, docs only) need no feature folder. Fast mode (targeted checks per commit, full `verify` before
  the review and again before the push) only when the user asks for it. Details: AGENTS.md §6.
- Add a library only when it's necessary, and justify it in `plan.md` (AGENTS.md §2).
- Use strict TypeScript, organize code by feature under `src/features/`, write Jest `*.spec.tsx` tests next to the file they test,
  and build UI from MUI with the theme in `src/app/theme.ts` (accessibility checked with `jest-axe`).

## Notes

- Jest transforms with `babel-jest` (`babel.config.cjs`). Vite does not use Babel. Types are checked separately by
  `tsc -b`, which includes the tests through `tsconfig.test.json`.

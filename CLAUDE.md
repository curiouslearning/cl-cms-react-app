# CLAUDE.md

Read and follow [AGENTS.md](AGENTS.md) and the [constitution](.specify/memory/constitution.md). The constitution is
authoritative.

## Essentials

- Work spec-first with the `/speckit-*` skills in `.claude/skills`: specify → clarify → plan → tasks → analyze → implement.
- You may go straight from tasks to implement without a human review stop, but stop and ask on a real spec gap or
  an unsettled product decision. A QA pass and human PR review happen after implementing.
- Make **one commit per task** (`<type>(<feature>): <TaskID> <summary>`), revertable on its own, and run
  `npm run verify` before each one. Don't squash or rewrite task commits before review.
- When a feature is finished, update `CHANGELOG.md` and generate `specs/<###-feature>/test-plan.md`.
- Add a library only when it's necessary, and justify it in `plan.md` (AGENTS.md §2).
- Use strict TypeScript, organize code by feature under `src/features/`, write Jest `*.spec.tsx` tests next to the file they test,
  and build UI from MUI with the theme in `src/app/theme.ts` (accessibility checked with `jest-axe`).

## Notes

- Jest transforms with `babel-jest` (`babel.config.cjs`). Vite does not use Babel. Types are checked separately by
  `tsc -b`, which includes the tests through `tsconfig.test.json`.

# cl-cms-app

A React + TypeScript app built with Vite, Tailwind CSS v4 and shadcn/ui. Tests are Jest spec files kept next to the code they test. Development follows [Spec Kit](https://github.com/github/spec-kit) spec-driven development.

## Scripts

| Command                 | Purpose                                           |
| ----------------------- | ------------------------------------------------- |
| `npm run dev`           | Start the Vite dev server                         |
| `npm run build`         | Type-check (`tsc -b`) and build for production    |
| `npm run preview`       | Serve the production build                        |
| `npm test`              | Run the `*.spec.ts(x)` files with Jest            |
| `npm run test:watch`    | Run tests in watch mode                           |
| `npm run test:coverage` | Run tests with a coverage report                  |
| `npm run typecheck`     | Type-check the app, tests and config              |
| `npm run lint`          | Lint with oxlint                                  |
| `npm run verify`        | lint → typecheck → test → build (all gates)       |

## Project structure (feature-driven)

```text
src/
├── app/                 # App shell / composition root
├── features/
│   └── counter/         # Example feature
│       ├── components/  # Counter.tsx + Counter.spec.tsx
│       ├── model/       # Pure domain logic + hooks (+ counter.spec.ts)
│       └── index.ts     # Public API of the feature
├── shared/
│   ├── ui/              # shadcn/ui components
│   └── lib/             # cn() and other helpers
└── test/                # Jest setup
```

## Writing tests

1. Put the test next to its target: `Counter.tsx` → `Counter.spec.tsx`, `counter.ts` → `counter.spec.ts`.
2. Name `it(...)` cases after the spec's acceptance criteria.
3. Drive the UI with React Testing Library and `user-event`, querying by role and label.

Jest only picks up `*.spec.ts(x)` files.

## Adding UI components

```bash
npx shadcn@latest add dialog
```

`components.json` puts new components in `src/shared/ui`.

## Spec-driven development

This project follows Spec Kit. See [AGENTS.md](AGENTS.md) for the full workflow and
[.specify/memory/constitution.md](.specify/memory/constitution.md) for the principles.

1. In Claude Code, run `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`.
2. Make **one commit per task**: `<type>(<feature>): <TaskID> <summary>`.
3. When the feature is done, update [CHANGELOG.md](CHANGELOG.md) and generate `specs/<###-feature>/test-plan.md`.
4. Add a library only when it's necessary, and justify it in the feature's `plan.md`.

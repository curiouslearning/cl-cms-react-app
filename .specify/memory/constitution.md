<!--
Sync Impact Report
- Version change: 1.1.0 → 2.0.0 (MAJOR: Principle III redefined in a backward-incompatible way)
- Modified principles:
  - III. Behavior-Driven Testing in Gherkin → III. Behavior-Focused Testing with Colocated Specs
    (Gherkin `.feature` + `.steps.tsx` in `__tests__/` replaced by `*.spec.ts(x)` files next to their target file)
  - II. Feature-Driven Architecture: `__tests__/` folder removed from the layout; specs sit beside their target
- Technology Stack: "BDD: jest-cucumber" row removed; "Routing: React Router v7 (library / data-router mode)" row added
- Workflow & Delivery Artifacts: acceptance criteria now map to `describe`/`it` cases; the test-plan traceability
  matrix references spec files and test names
- Templates: test-plan-template.md ✅ updated · AGENTS.md ✅ · CLAUDE.md ✅ · README.md ✅
- Deferred TODOs: none

Previous: 1.1.0 (2026-09-30), added Principles VIII–IX and Delivery Artifacts
-->

# cl-cms-app Constitution

## Core Principles

### I. Strict Type Safety (NON-NEGOTIABLE)

- TypeScript runs in `strict` mode with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `noImplicitReturns`, `noImplicitOverride` and `noPropertyAccessFromIndexSignature` enabled. These flags MUST NOT be
  relaxed.
- `any` is forbidden. Use `unknown` and narrow it. `@ts-ignore` is forbidden; `@ts-expect-error` is allowed only with a
  written justification.
- Non-null assertions (`!`) and unchecked type casts (`as X`) need a justifying comment. Prefer type guards.
- Union states MUST be discriminated and handled exhaustively (a `never` check in `switch`).
- Test code is type-checked with the same strictness (`tsconfig.test.json`).

**Rationale**: the compiler catches defects earlier and more cheaply than tests or users do.

### II. Feature-Driven Architecture

Source code is organized by domain or feature, not by technical layer:

```text
src/
├── app/            # Composition root: App shell, providers, routing
├── features/
│   └── <feature>/
│       ├── components/   # Feature-specific React components
│       ├── model/        # Domain logic (pure TS), hooks, state
│       ├── api/          # Data access for this feature (optional)
│       └── index.ts      # PUBLIC API: the only entry point other code may import
├── shared/
│   ├── ui/         # Design-system primitives (shadcn/ui)
│   ├── lib/        # Generic, framework-agnostic helpers
│   └── hooks/      # Generic reusable hooks
└── test/           # Global test setup and stubs
```

Tests are not kept in a separate folder: each `*.spec.ts(x)` file sits next to the file it tests
(`Counter.tsx` → `Counter.spec.tsx`, `counter.ts` → `counter.spec.ts`).

- A feature MUST expose its public API only through its `index.ts`. Deep imports into another feature
  (`@/features/x/components/...`) are forbidden.
- Features MUST NOT import from other features' internals. Shared code moves to `shared/`, and only once a second
  consumer exists.
- `shared/` MUST NOT import from `features/` or `app/`.
- Domain logic in `model/` is pure TypeScript with no React imports. That keeps it testable and portable.
- Use the `@/` path alias for cross-folder imports and relative imports inside a feature.

**Rationale**: collocating by feature keeps change local, lets teams own slices, and makes a feature easy to delete.

### III. Behavior-Focused Testing with Colocated Specs (NON-NEGOTIABLE)

- Tests are Jest spec files named `<target>.spec.ts` or `<target>.spec.tsx` and live **next to the file they test**,
  in the same folder. A spec file tests its target; cross-cutting flows (routing, app shell) are tested next to the
  component that composes them.
- Every acceptance criterion in a spec MUST map to at least one `it(...)` case. The `describe`/`it` wording follows the
  spec's acceptance criteria, so the test names read as behavior (for example
  `it('disables Increment at the maximum')`).
- Tests assert user-observable behavior through React Testing Library, preferring queries by role, label and text.
  Asserting on implementation details (internal state, class names, snapshot dumps of markup) is forbidden. Pure
  `model/` functions are tested through their inputs and outputs.
- User interaction uses `@testing-library/user-event`, not `fireEvent`, unless no alternative exists.
- Test-first: write the spec case before the implementation, confirm it fails, then implement (Red → Green → Refactor).
- Network and other external boundaries are mocked at the edge (for example an in-memory API implementation behind the
  feature's API interface). Domain logic is never mocked.

**Rationale**: colocated specs keep a behavior's test beside its code, so a change and its test move together, and
test names written from acceptance criteria keep spec, tests and code aligned.

### IV. Green Build & Tests (NON-NEGOTIABLE)

A change is complete only when all of these succeed locally and in CI:

1. `npm run lint`: zero errors
2. `npm run typecheck`: zero errors
3. `npm test`: all spec files pass, with no skipped (`.skip`/`.only`/`todo`) tests merged
4. `npm run build`: production build succeeds

`npm run verify` runs all four gates in order. Merging while a gate is red is forbidden.

### V. Component-Driven UI

- Styling uses Tailwind CSS utility classes with theme tokens defined as CSS variables in `src/index.css`. Ad-hoc
  hex colors and inline `style` objects are forbidden unless the value is dynamic.
- UI primitives come from **shadcn/ui** (Radix UI + Tailwind) and live in `src/shared/ui`. Add them with
  `npx shadcn@latest add <component>`. Compose them; do not fork them per feature.
- Class names are merged with `cn()` from `@/shared/lib/utils`. Variants are declared with `class-variance-authority`.
- Components are function components with typed props. Keep them small, with a single responsibility, and move logic
  into hooks or `model/`.

### VI. Accessibility First

- Interactive elements MUST be reachable and usable by keyboard and MUST have an accessible name.
- Use semantic HTML before ARIA. Radix primitives supply focus management. Do not override it.
- Target WCAG 2.2 AA color contrast. Because tests query by role and label (Principle III), accessibility regressions
  surface as test failures.

### VII. Simplicity & Performance

- YAGNI: don't add a global state library, router or data-fetching layer until a spec needs one, and justify the
  addition in the plan's Complexity Tracking.
- Split code per route or feature with `React.lazy` once the bundle grows. Watch the gzip size that `vite build`
  reports.
- Avoid premature memoization. Add `useMemo`/`useCallback`/`memo` only when profiling shows a need.

### VIII. Spec-Driven, AI-Assisted Development (NON-NEGOTIABLE)

- Every feature, and every non-trivial change, goes through Spec Kit: **specify → (clarify) → plan → tasks →
  (analyze) → implement**, using the matching `/speckit-*` skills. Code without a spec, plan and task list MUST NOT
  be merged. Trivial fixes such as typos, dependency patches or config tweaks are the exception, and they still need
  a CHANGELOG entry.
- Spec artifacts live in `specs/<###-feature>/` (`spec.md`, `plan.md`, `tasks.md`, `test-plan.md`, and optional
  `research.md`, `data-model.md`, `contracts/`). They are committed along with the code.
- The spec is the source of truth. If implementation shows the spec is wrong, update the spec (and plan/tasks) first,
  then change the code. Do not let the code and the spec drift apart.
- AI agents (Claude Code and others) MUST follow [AGENTS.md](../../AGENTS.md). They work one task at a time, in the
  order `tasks.md` gives, and mark each task `[X]` when it's done.
- Humans review the spec and plan before implementation starts, and review every commit during it.

**Rationale**: specs make AI-generated work reviewable, traceable and reproducible.

### IX. Dependency Discipline

- Add a library only when it is **necessary**: the platform (browser APIs, React, TypeScript) and the existing
  dependencies can't reasonably meet the need, or building it in-house would cost clearly more to write and maintain.
- Each new runtime or dev dependency MUST be justified in the feature's `plan.md` (Technical Context or Complexity
  Tracking) with:
  1. the problem it solves,
  2. the alternatives considered, including "write it ourselves" and existing dependencies,
  3. its bundle-size impact (runtime dependencies), maintenance health, license and security posture.
- Prefer small, well-maintained, tree-shakeable, typed packages. Adding a second library that duplicates an existing
  one's job (for example two date libraries or two state managers) is forbidden.
- Dependency additions and removals are recorded in `CHANGELOG.md`.

**Rationale**: every dependency adds attack surface, bundle weight and upgrade work.

## Technology Stack

| Concern         | Choice                                                     |
| --------------- | ---------------------------------------------------------- |
| Language        | TypeScript (strict)                                        |
| UI              | React 19                                                   |
| Build / dev     | Vite                                                       |
| Styling         | Tailwind CSS v4 (`@tailwindcss/vite`)                      |
| Components      | shadcn/ui (Radix UI primitives, `lucide-react` icons)      |
| Routing         | React Router v7 (`react-router`, library / data-router mode) |
| Test runner     | Jest + jsdom (via `babel-jest`)                            |
| Test utilities  | React Testing Library, `user-event`, `jest-dom`            |
| Lint            | oxlint                                                     |

A dependency that changes a row in this table requires a constitution amendment. Any other new dependency follows
Principle IX.

## Development Workflow & Quality Gates

1. **Specify** (`/speckit-specify`): write user stories with Given/When/Then acceptance criteria. These become the
   `it(...)` cases in the colocated spec files. Optionally run `/speckit-clarify` to resolve ambiguity.
2. **Plan** (`/speckit-plan`): the plan's Constitution Check MUST confirm Principles I–IX, name the target
   `src/features/<feature>/` folder, and justify every new dependency (Principle IX).
3. **Tasks** (`/speckit-tasks`): the spec-writing (test) tasks come before the implementation tasks for each story. The
   final Polish phase MUST include the tasks "Generate `test-plan.md`" and "Update `CHANGELOG.md`". Optionally run
   `/speckit-analyze` to check consistency.
4. **Implement** (`/speckit-implement`): Red → Green → Refactor, **one commit per task** (see Delivery Artifacts).
   Finish with `npm run verify`.
5. **Review**: reviewers check that feature boundaries are respected, that no strictness was relaxed, that every
   acceptance criterion has a test case, that each commit maps to a task, and that `test-plan.md` and `CHANGELOG.md`
   are up to date.

## Delivery Artifacts

### One commit per spec task

- Each task in `tasks.md` is delivered as **exactly one commit**. Do not bundle several tasks into one commit, and do
  not spread one task over several (fix-ups are squashed before merging).
- A task commit contains the task's code, its tests, and the `[X]` update for that task in `tasks.md`. All quality
  gates (Principle IV) must pass at that commit.
- Commit messages follow Conventional Commits and cite the task ID and feature:

  ```text
  <type>(<feature>): <TaskID> <imperative summary>

  <optional body: what and why>

  Spec: specs/<###-feature>/tasks.md#<TaskID>
  ```

  Example: `feat(counter): T014 disable increment at maximum`.
  Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `build`, `ci`, `perf`, `style`.
- Spec artifacts (`spec.md`, `plan.md`, `tasks.md`) are committed as a `docs(<feature>): ...` commit before the first
  task commit.

### `test-plan.md` (generated when a feature is done)

- When all tasks in a feature are complete, generate `specs/<###-feature>/test-plan.md` from
  `.specify/templates/test-plan-template.md`. This is the feature's last task.
- It MUST contain: scope and out-of-scope, a traceability matrix (user story → acceptance criterion → spec file →
  test name), test types and environments, manual and exploratory test checklists for anything automation
  doesn't cover (visual, cross-browser, assistive technology), coverage results from `npm run test:coverage`, the
  results of the latest `npm run verify`, known gaps and risks, and a sign-off.
- Every acceptance criterion in `spec.md` MUST appear in the traceability matrix. Any criterion without an automated
  test must be justified there.

### `CHANGELOG.md`

- The repo-root `CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
  [Semantic Versioning](https://semver.org/).
- Every feature adds entries under `## [Unreleased]`, grouped as `Added`, `Changed`, `Deprecated`, `Removed`,
  `Fixed` and `Security`, with a link to the feature's spec folder. Write entries for users, not as a commit dump.
- On release, `[Unreleased]` becomes `## [x.y.z] - YYYY-MM-DD` and the `version` in `package.json` is bumped to match.
- Dependency additions and removals, and constitution amendments, are always recorded.

## Governance

- This constitution supersedes other conventions in this repository. Where guidance conflicts, it wins.
- Amendments require a PR that updates this file, bumps the version, and records the change in the Sync Impact Report.
  - **MAJOR**: a principle is removed or redefined in a backward-incompatible way.
  - **MINOR**: a principle or section is added or materially expanded.
  - **PATCH**: wording is clarified with no semantic change.
- Every PR review verifies compliance. Any deviation must be justified in the plan's Complexity Tracking section.
- Runtime guidance for AI agents lives in `AGENTS.md`. Tool-specific files such as `CLAUDE.md` defer to it.

**Version**: 2.0.0 | **Ratified**: 2026-09-30 | **Last Amended**: 2026-09-30

<!--
Sync Impact Report
- Version change: 5.0.0 → 5.0.1 (PATCH: a wording correction in Development Workflow, "Machine load", with no change of
  rule; approved by the project owner on 19 Dec 2026). The bullet said `jest.config.js` uses two workers only when
  `CI=true`; it now says Jest gets two workers when `CI=true` and `GITHUB_ACTIONS` is unset, and one fewer than the
  CPUs, from two to four, on a GitHub runner (Git Issue #132). No principle is touched.

Previous report (5.0.0):
- Version change: 4.5.0 → 5.0.0 (MAJOR: NON-NEGOTIABLE Principle IV is redefined: a change is complete when its gates
  succeed in CI on its pull request, no longer also locally at the end of the branch; Principle VIII item 2 changes
  with it)
- Reason: curiouslearning/cl-cms-express-api#137 (spec documents' numbers set at merge, by script) and #143 (fast mode
  by default, CI the one full run, more agents), the API's rules (its constitution 1.9.0 and 1.10.0) in this
  repository's words (specs/143-spec-numbers-fast-flow T007, T010).
- Modified principles (both approved by the maintainer on 2026-12-18; T010):
  - IV. Green Build & Tests (NON-NEGOTIABLE): the opening sentence of the gate list now says the gates succeed in CI
    on the pull request, the branch's full run; each commit runs fast mode, the default; full local mode on request;
    the release's check step runs them all locally once, on `develop`. It no longer has a full local run at the end of
    the branch, before the review and again before the push.
  - VIII. Spec-Driven, AI-Assisted Development (NON-NEGOTIABLE), item 2: the reviewer runs the fast-mode checks for
    what it reads (Principle IV's full run is CI's, on the pull request), instead of re-running the quality gates; a
    commit that only fixes a red CI check lands after the review without a second review.
  Principle III's "the TESTSPEC counts are updated to match" stays true: the stamp writes section 3's counts.
- Added sections: none (Living Specs gains the bullet Numbers at merge).
- Other changes:
  - Development Workflow: the CMS flow's merge step stamps; the release's step 1 has a place for the two check
    results, step 2 runs CI (with `specs:check --require-stamped`) and one full local run of `develop` in Docker, step
    3 decides with both results; step 4 runs fast mode with no full local run at the end of the branch; step 5 reviews
    once the commits are in, runs the fast-mode checks, and "pushed once" is one push for the reviewed work (further
    pushes only fix CI, carry the person's findings, or are the stamp push); CI on every pull request is the one full
    run, `verify` runs every gate (nothing runs only locally), a red check is fixed one commit per failure, and the
    agent stops and tells the person after two fix pushes on the same check or a flaky or infrastructure failure;
    Merging several branches stamps instead of resolving the documents by hand, with the stamp commit's rules.
  - Delivery Artifacts: a task commit passes lint, typecheck and its folders' specs (fast mode); the gates are green
    in CI on the pull request; the stamp commit has no TaskID; `test-plan.md` gives the latest full run's results.
  - Living Specs: document updates are a body and a fragment; Numbers at merge; Fast mode is the default, with "the
    spec files for the files the commit touches" defined as the touched folder's own (never `--findRelatedTests`,
    measured in specs/143-spec-numbers-fast-flow research R2) and full local mode on request; Machine load allows five
    agents and two heavy jobs, counted by their gate containers; documents-only work never waits.
- Templates: tasks-template.md ✅ updated (the documents' tasks by fragment, the gates line); spec-template.md,
  plan-template.md, checklist-template.md, test-plan-template.md ✅ no change needed.
- Runtime guidance: AGENTS.md ✅ updated (§1, §4, §6) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ updated (scripts) ·
  env.README.md ✅ updated (section 5) · CHANGELOG.md ✅ updated · docs/specs/DEVSPEC.md and TESTSPEC.md ✅ updated by
  fragments (stamped at merge).
- Migration: a branch in flight under the old numbers rule finishes under it (Numbers at merge). No code migration.
- Deferred TODOs: none.

Previous: 4.5.0 (2026-12-17), the workflow rules of issue #136 (record kept as written)
-->

<!--
Sync Impact Report (4.5.0, kept for history)
- Version change: 4.4.0 → 4.5.0 (MINOR: guidance is materially expanded; no principle removed or redefined)
- Modified principles:
  - VIII. Spec-Driven, AI-Assisted Development (NON-NEGOTIABLE): item 2 now reads "An independent review of every
    branch before its pull request into `develop` is opened (so before it merges)" (was: "of every pull request
    before it merges into `develop`"); the rest of the principle is unchanged. A person (George Dzavashvili)
    approved this rewording on 2026-12-17. The guarantee is unchanged: nothing merges unreviewed. Still MINOR under
    Governance: the principle is not redefined in a backward-incompatible way.
  - IV. Green Build & Tests (NON-NEGOTIABLE): in fast mode the full run happens at the end of the branch, before the
    review, and again after the review's last fix, before the push; one run is enough when the review has no findings
    (was: once at the end of the branch, before the pull request is opened). The rest of the principle is unchanged.
    A person (George Dzavashvili) approved this rewording on 2026-12-17. The guarantee is kept: nothing is pushed
    without a full run. Still MINOR under Governance.
- Added sections: none (Development Workflow gains the paragraphs Each issue names its workflow, CMS release workflow,
  Every part is releasable and Exploration workflow; Order of work becomes CMS flow, nine steps ending at the merge
  into `develop`; the `main` paragraph is folded into the CMS release workflow)
- Removed sections: none
- Other changes: Development Workflow step 5 (independent review) reviews the branch locally once its full gates pass,
  before it is pushed; the pull request description lists the findings and the commits that fixed them; the branch is
  pushed once. The feature map card says merged, waiting for release, at the merge into `develop`. The pull request
  from `develop` into `main` is opened once each working day, carries several issues, and closes them at the merge.
- Templates: tasks-template.md, spec-template.md, plan-template.md, checklist-template.md, test-plan-template.md ✅ no
  change needed (none states the order of work or the release)
- Runtime guidance: AGENTS.md ✅ updated (§1) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ no change needed (it
  says only that pull requests target `develop` and only `develop` is merged into `main`) · CHANGELOG.md ✅ updated ·
  docs/specs/TESTSPEC.md ✅ updated (section 6, v0.23)
- Migration: none needed (process rules only; no code changes).
- Reason: issue curiouslearning/cl-cms-express-api#136: review before the pull request, and a daily release workflow.
- Deferred TODOs: none
- Review fixes (same version, after the independent review of the #136 branch):
  - A merge into `main` does not deploy directly: it publishes the image and opens a pin pull request on
    cl-cms-infra-tofu, whose merge deploys the live (test) server (docs/deploy.md).
  - "Pushed once" means once rather than before and after the review, not a ban on later pushes: findings from the
    person's review become task commits, join the description's list and are pushed together.
  - Fast mode (Living Specs): `verify` runs before the review and again after its last fix, before the push (one run
    when the review has no findings).
  - The release no longer waits for "`develop` is green", which cannot be checked (CI does not run on pushes to
    `develop`); its checks run in step 2.
  - At most one release pull request per repo is open at a time; on no, it is closed with the reason and the next
    working day starts again.
  - AGENTS.md's "the only required human stop" is scoped to the CMS flow; the release and exploration workflows each
    have their own human decision. This constitution has no such sentence.
  - Nits: the issue body names its workflow; small changes follow the CMS flow without the Spec Kit steps; the
    release pull request lists its issues as `Closes curiouslearning/cl-cms-express-api#n` lines, so they close on the
    merge into `main`, the default branch.
  - Who starts a release (decided by the user on 2026-12-17): only the person, when they ask; no agent opens a release
    pull request on its own. The session says, at most once a working day, when `develop` has merged work since the
    last release and no hold is recorded, and waits.
  - Two repos (decided by the user on 2026-12-17): each repo releases on its own; when a web change needs an unreleased
    API change, the API releases first, or the hold is written on the feature map.

Previous: 4.4.0 (2026-12-14), the workflow rules of issue #38 (record kept as written)
-->

<!--
Sync Impact Report (4.4.0, kept for history)
- Version change: 4.3.0 → 4.4.0 (MINOR: guidance is materially expanded; no principle removed or redefined)
- Modified principles:
  - II. Feature-Driven Architecture: the folder tree puts hooks in `components/` and says `model/` is pure TypeScript
    with no React, as the rule under it already said (the tree listed hooks under `model/`).
  - III. Behavior-Focused Testing: tests are never optional (the `/speckit-tasks` skill says otherwise; this principle
    wins); removed code takes its tests with it, and the pull request counts tests added and removed.
  - IV. Green Build & Tests: in fast mode the full run happens once at the end of the branch, before the pull request.
  - VIII. Spec-Driven, AI-Assisted Development: the agent answers clarify and analyze questions itself and records
    them in `spec.md`, and stops only for a real product decision; the QA pass becomes the independent review of every
    pull request into `develop`.
- Added sections: none (Development Workflow gains the paragraphs Order of work, Branches, CI on every pull request,
  `main` and Merging several branches; Living Specs gains Machine load)
- Removed sections: none
- Other changes: Development Workflow steps 1, 3 and 5 follow Principle VIII; "One commit per spec task" adds merge
  commits only; fast mode runs `verify` once before the pull request is opened (was: in CI before merging) and
  defines the gate for a documents-only commit.
- Templates: tasks-template.md ✅ updated (tests MANDATORY, each story's spec-file tasks before its implementation
  tasks; no "OPTIONAL" or "if requested") · spec-template.md ✅ no
  change needed · plan-template.md ✅ no change needed · checklist-template.md ✅ no change needed ·
  test-plan-template.md ✅ no change needed
- Runtime guidance: AGENTS.md ✅ updated (§1, §6) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ updated (Spec-driven
  development) · CHANGELOG.md ✅ updated · docs/specs/TESTSPEC.md ✅ updated (section 6) · docs/specs/DEVSPEC.md ✅ updated
  (section 3 layout line) · .github/workflows/ci.yml and docs/deploy.md ✅ updated (they cite "CI on every pull
  request")
- Migration: none needed (process rules only; no code changes).
- Reason: issue curiouslearning/cl-cms-express-api#38: the workflow rules the user approved, which answer the trial
  run's findings.
- Deferred TODOs: "Human review of the PR or branch before it merges. Nothing merges without it." is kept as written:
  the rules add the independent review and a person's go-ahead for `main`, and do not say whether a person must
  still review each pull request into `develop`. The Spec Kit skills in `.claude/skills/` (clarify and analyze ask
  the user; tasks calls tests optional) are not changed; this constitution wins where they conflict.

Previous: 4.3.0 (2026-12-09), a section on living specs and Spec Kit
-->

<!--
Sync Impact Report (4.3.0, kept for history)
- Version change: 4.2.0 → 4.3.0 (MINOR: a section is added; no principle removed or redefined)
- Modified principles:
  - IV. Green Build & Tests: names fast mode as the case where the local run is narrower than CI's.
  - VIII. Spec-Driven, AI-Assisted Development: the four living documents in `docs/specs/` are the source of truth for
    the product, and a feature's spec governs its own change; the small-change exception also covers documentation-only
    changes and names what such changes still owe.
- Added sections: Living Specs (SDAD) and Spec Kit
- Removed sections: none
- Other changes: Development Workflow gains step 0 (read the living documents) and the living-document tasks in the
  Polish phase; "One commit per spec task" names fast mode as the one exception to running every gate locally.
- Templates: tasks-template.md ✅ updated (living-document tasks) · spec-template.md ✅ updated (issue and requirement
  ids) · plan-template.md ✅ no change needed · checklist-template.md ✅ no change needed · test-plan-template.md ✅ no
  change needed
- Runtime guidance: AGENTS.md ✅ updated (§1, §4, §6) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ updated ·
  docs/specs/TESTSPEC.md ✅ updated (sections 3, 6) · docs/specs/DEVSPEC.md ✅ updated (commands table)
- Reason: issue curiouslearning/cl-cms-express-api#38, on the user's instruction: one written rule for how the SDAD
  documents and the Spec Kit folders fit together.
- Deferred TODOs: none

Previous: 4.2.0 (2026-10-06), Principle IV gate 5 (chunk graph); Principle VII chunk-graph rules
-->

<!--
Sync Impact Report (4.2.0, kept for history)
- Version change: 4.1.0 → 4.2.0 (MINOR: gate 5 is materially expanded; no principle removed or redefined)
- Modified principles:
  - IV. Green Build & Tests: gate 5 (`npm run size`) also requires a sound chunk graph in the production build: no
    import cycle between chunks, and no chunk statically importing a lazily loaded one.
  - VII. Simplicity & Performance: the lazy-loading rules add that a chunk-splitting configuration must keep the chunk
    graph sound, and that prefetching must never import code (it only hints the browser).
- Added sections: none · Removed sections: none
- Templates: plan-template.md ✅ no change needed · spec-template.md ✅ no change needed · tasks-template.md ✅ no change
  needed · checklist-template.md ✅ no change needed · test-plan-template.md ✅ no change needed
- Runtime guidance: AGENTS.md ✅ updated (§4 commands) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ updated
  (Scripts, start-up budget)
- Reason: QA found a chunk cycle (spec 004, T040) that crashed the production build on first render while all five
  gates passed (spec 004, T045/T046).
- Deferred TODOs: none

Previous: 4.1.0 (2026-10-06), Principle IV gate 5 (size); Principle VII start-up budget
-->

<!--
Sync Impact Report (4.1.0, kept for history)
- Version change: 4.0.0 → 4.1.0 (MINOR: a new required quality gate and materially expanded performance guidance; no
  principle removed or redefined)
- Modified principles:
  - IV. Green Build & Tests: a fifth gate, `npm run size` (initial JS within the 150 kB gzip budget, as Vite's build
    report measures it); `npm run verify` now runs all five.
  - VII. Simplicity & Performance: the start-up budget is stated (≤ 150 kB gzip initial JS: the entry chunk plus
    every chunk it imports statically) with how it is kept: load on demand everything the first screen doesn't need,
    shared lazy chunks, idle prefetching.
- Added sections: none · Removed sections: none
- Templates: plan-template.md ✅ no change needed (its Performance Goals field covers the budget) · spec-template.md ✅
  no change needed · tasks-template.md ✅ no change needed (its Polish phase ends with `npm run verify`) ·
  checklist-template.md ✅ no change needed · test-plan-template.md ✅ no change needed (its build row records the
  bundle size)
- Runtime guidance: AGENTS.md ✅ updated (§4 commands) · CLAUDE.md ✅ updated (Essentials) · README.md ✅ updated
  (Scripts)
- Reason: the user's decision (spec 004 QA follow-up): keep the 150 kB budget, load modules when they are needed, and
  make the size check a required gate.
- Deferred TODOs: none

Previous: 4.0.0 (2026-10-06), Principle V: MUI with one theme; Principle VI: automated axe checks
-->

<!--
Sync Impact Report (4.0.0, kept for history)
- Version change: 3.1.0 → 4.0.0 (MAJOR: Principle V is redefined in a backward-incompatible way: the component
  library and styling system change from shadcn/ui + Radix + Tailwind to MUI; code following the old rules no longer
  complies)
- Modified principles:
  - V. Component-Driven UI: MUI (Material UI) components and a single typed theme (`src/app/theme.ts`) replace
    shadcn/ui, Radix, Tailwind utility classes, `cn()` and `class-variance-authority`. Styling goes through the theme,
    `sx` and `styled`; colors come only from the theme palette.
  - VI. Accessibility First: MUI supplies focus management (Radix no longer named). Every route and dialog MUST have
    an automated axe check (`jest-axe`) with zero violations; disabling a rule needs a written, reviewed reason.
    Semantic colors MUST meet WCAG AA, checked by a test against the theme in light and dark.
- Technology Stack: Styling row → MUI theme + Emotion (`sx`, `styled`); Components row → MUI (`@mui/material`,
  `@mui/icons-material`); Test utilities row adds `jest-axe`.
- Project structure: `shared/ui` holds thin MUI-based primitives.
- Added sections: none · Removed sections: none
- Templates: plan-template.md ✅ no change needed · spec-template.md ✅ no change needed · tasks-template.md ✅ no
  change needed · checklist-template.md ✅ no change needed · test-plan-template.md ✅ no change needed
- Runtime guidance: AGENTS.md ✅ updated (§2 approved list, §3 UI and accessibility conventions) · CLAUDE.md ✅ updated
  (Essentials) · README.md: updated by spec 004 once the migration is complete
- Deferred: existing code is migrated by spec 004-mui-migration; until that branch completes, files it has not reached
  yet still use Tailwind classes.

Previous: 3.1.0 (2026-10-02), Delivery Artifacts: fixes to committed tasks become new tasks
-->

<!--
Sync Impact Report (3.1.0, kept for history)
- Version change: 3.0.0 → 3.1.0 (MINOR: the Delivery Artifacts rule for fixing committed tasks is materially
  expanded and made a single, stricter path; no principle is removed or redefined)
- Modified principles: none
- Delivery Artifacts → "One commit per spec task": a defect found after a task is committed MUST now be fixed as a
  NEW task appended to `tasks.md` (next free ID, naming the task it fixes) and delivered as its own commit under the
  new ID. The previous options ("a new commit citing the same task ID, or a new task") are replaced by this one.
- Added sections: none · Removed sections: none
- Templates: plan-template.md ✅ no change needed · spec-template.md ✅ no change needed · tasks-template.md ✅ no
  change needed · checklist-template.md ✅ no change needed · test-plan-template.md ✅ no change needed
- Runtime guidance: AGENTS.md ✅ updated (§1 rule 4) · CLAUDE.md ✅ no change needed (it does not state the fix rule;
  "Don't squash or rewrite task commits before review" still holds)
- Recorded in CHANGELOG.md under [Unreleased] → Changed
- Deferred TODOs: none

Previous: 3.0.0 (2026-10-02), Principle VIII: human review stop removed; per-task revertable commits
-->

<!--
Sync Impact Report (3.0.0, kept for history)
- Version change: 2.0.0 → 3.0.0 (MAJOR: part of NON-NEGOTIABLE Principle VIII removed and redefined)
- Modified principles:
  - VIII. Spec-Driven, AI-Assisted Development: the human review stop between tasks and implement is removed.
    Agents run specify → clarify → plan → tasks → analyze → implement without a routine review stop, but MUST still
    stop and ask on a real spec gap, contradiction or unsettled product decision. Reviewability now comes from
    per-task commits, a QA verification pass, and human review of the PR/branch before merge.
- Development Workflow & Quality Gates: step 5 "QA verification" added (independent QA agent); step 6 "Review" is now
  human review of the PR or branch before merge.
- Delivery Artifacts → "One commit per spec task": strengthened. Each task commit MUST stand alone and be revertable
  (`git revert <sha>` undoes exactly one task), every gate stays green at every commit, and task commits MUST NOT be
  squashed or rewritten before review; post-commit fixes are new commits citing the task ID. Message format unchanged.
- Added sections: none · Removed sections: none
- Templates: plan-template.md ✅ no change needed · spec-template.md ✅ no change needed · tasks-template.md ✅ no
  change needed · checklist-template.md ✅ no change needed (its "reviewer" wording is about checklist items, not the
  gate) · test-plan-template.md ✅ no change needed
- Runtime guidance: AGENTS.md ✅ updated (§1 intro, steps table, rules 1 and 4) · CLAUDE.md ✅ updated (Essentials)
- Not changed on purpose: specs/001-cms-frontend/plan.md (historical record of the v2.0.0 gate)
- Deferred TODOs: none

Previous: 2.0.0 (2026-09-30), Principle III redefined as colocated Jest specs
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
│       ├── components/   # Feature-specific React components and their hooks
│       ├── model/        # Domain logic and state (pure TS, no React)
│       ├── api/          # Data access for this feature (optional)
│       └── index.ts      # PUBLIC API: the only entry point other code may import
├── shared/
│   ├── ui/         # Design-system primitives (thin MUI-based components)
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
- Tests are never optional. The `/speckit-tasks` skill calls tests optional; this principle wins.
- A change that removes code removes that code's tests in the same commit. No test stays for code that no longer
  exists or can no longer be reached. The pull request says how many tests it added and removed, and the TESTSPEC
  counts are updated to match.

**Rationale**: colocated specs keep a behavior's test beside its code, so a change and its test move together, and
test names written from acceptance criteria keep spec, tests and code aligned.

### IV. Green Build & Tests (NON-NEGOTIABLE)

A change is complete only when all of these succeed in CI on its pull request, the branch's full run (each commit
runs a narrower set locally in fast mode, the default, see "Living Specs (SDAD) and Spec Kit"; in full local mode, when
a person asks for it, all of them also pass locally at every commit; the release's check step runs them all locally
once, on `develop`):

1. `npm run lint`: zero errors
2. `npm run typecheck`: zero errors
3. `npm test`: all spec files pass, with no skipped (`.skip`/`.only`/`todo`) tests merged
4. `npm run build`: production build succeeds
5. `npm run size`: the production build's chunk graph is sound (no import cycle between chunks, no chunk statically
   importing a lazily loaded one), and initial JS (the entry chunk plus every chunk it imports statically) is at most
   150 kB gzip, as Vite's build report measures it

`npm run verify` runs all five gates in order. Merging while a gate is red is forbidden.

### V. Component-Driven UI

- UI is built from **MUI (Material UI)** components. Shared primitives that the features reuse live in
  `src/shared/ui` as thin wrappers around MUI; compose them, do not fork them per feature.
- All visual values come from the single typed theme in `src/app/theme.ts` (palette for light and dark color
  schemes, typography, shape, spacing). Style with the theme, `sx` and `styled`. Ad-hoc hex colors and inline `style`
  objects are forbidden unless the value is dynamic; utility-class frameworks are not used.
- Import MUI components per component (`@mui/material/Button`) and icons per icon (`@mui/icons-material/Edit`) to keep
  bundles small.
- Components are function components with typed props. Keep them small, with a single responsibility, and move logic
  into hooks or `model/`.

### VI. Accessibility First

- Interactive elements MUST be reachable and usable by keyboard and MUST have an accessible name.
- Use semantic HTML before ARIA. MUI components supply focus management (dialogs trap focus and return it to the
  opener). Do not override it. Focus indicators MUST stay visible.
- Target WCAG 2.2 AA color contrast. The theme's text and semantic colors MUST be checked by a test against their
  backgrounds, in light and dark.
- Every route and every dialog MUST have an automated accessibility check (`jest-axe`) with zero violations. A rule may
  only be disabled with a written reason in the spec file, reviewed in the PR. Because tests query by role and label
  (Principle III), accessibility regressions also surface as test failures.

### VII. Simplicity & Performance

- YAGNI: don't add a global state library, router or data-fetching layer until a spec needs one, and justify the
  addition in the plan's Complexity Tracking.
- Start-up budget: at most 150 kB gzip of initial JS (gate 5). Changing the budget is a constitution amendment.
- Load on demand everything the first screen doesn't need: sections, the signed-in shell, dialogs and anything
  only they use go behind `React.lazy` or `import()`; shared lazy code goes into a few cacheable chunks rather than
  into the start-up set; likely-next code may be prefetched while the browser is idle, never statically, and only
  as a browser hint (`<link rel="prefetch">`), never by importing it. Chunk-splitting settings must keep the chunk
  graph sound (gate 5).
- Every lazy boundary shows the accessible loading state and sits inside an error boundary that offers a retry.
- Avoid premature memoization. Add `useMemo`/`useCallback`/`memo` only when profiling shows a need.

### VIII. Spec-Driven, AI-Assisted Development (NON-NEGOTIABLE)

- Every feature, and every non-trivial change, goes through Spec Kit: **specify → (clarify) → plan → tasks →
  (analyze) → implement**, using the matching `/speckit-*` skills. Code without a spec, plan and task list MUST NOT
  be merged. Small changes (typo fixes, dependency patches, config tweaks and documentation-only changes) are the
  exception; see "Living Specs (SDAD) and Spec Kit" for what they still owe.
- Spec artifacts live in `specs/<###-feature>/` (`spec.md`, `plan.md`, `tasks.md`, `test-plan.md`, and optional
  `research.md`, `data-model.md`, `contracts/`). They are committed along with the code.
- The four living documents in `docs/specs/` are the source of truth for the product; a feature's spec governs its
  own change (see "Living Specs (SDAD) and Spec Kit"). If implementation shows the feature's spec is wrong, update the
  spec (and plan/tasks) first, then change the code. Do not let the code and the specs drift apart.
- AI agents (Claude Code and others) MUST follow [AGENTS.md](../../AGENTS.md). They work one task at a time, in the
  order `tasks.md` gives, and mark each task `[X]` when it's done.
- Agents MAY run the whole flow (specify → clarify → plan → tasks → analyze → implement) without stopping for a
  routine human review between steps. The agent answers the clarify and analyze questions itself and records the
  answers in `spec.md`. It stops for a person only on a real product decision: a gap or contradiction it cannot settle
  from the living documents and the feature's spec. Agents MUST NOT invent product decisions to avoid stopping.
- Reviewability comes from three things, and all three are required:
  1. **Per-task commits** that each stand alone and can be reverted on their own (see Delivery Artifacts).
  2. **An independent review of every branch** before its pull request into `develop` is opened (so before it
     merges): a reviewer separate from the author, started by the session that started the work, checks every acceptance criterion against the code and
     tests and runs the fast-mode checks for what it reads (Principle IV's full run is CI's, on the pull request); a
     commit that only fixes a red CI check lands after the review without a second review. Each finding becomes a task
     with its own commit on the same branch.
  3. **Human review of the PR or branch before it merges.** Nothing merges without it.

**Rationale**: specs make AI-generated work traceable and reproducible. Small, revertable commits plus an
independent review keep it reviewable without a stop at every step, and the human merge review keeps a person
accountable for what ships.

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
| Styling         | MUI theme + Emotion (`sx`, `styled`), `src/app/theme.ts`   |
| Components      | MUI (`@mui/material`, `@mui/icons-material`)               |
| Routing         | React Router v7 (`react-router`, library / data-router mode) |
| Test runner     | Jest + jsdom (via `babel-jest`)                            |
| Test utilities  | React Testing Library, `user-event`, `jest-dom`, `jest-axe` |
| Lint            | oxlint                                                     |

A dependency that changes a row in this table requires a constitution amendment. Any other new dependency follows
Principle IX.

## Development Workflow & Quality Gates

**Each issue names its workflow** in the issue body before work starts: the CMS flow for code that ships, the
exploration workflow for a question.

**CMS flow (order of work).** Nine steps, ending at the merge into `develop`: roadmap feature → GitHub issue → read the
four living documents → Spec Kit plan → Spec Kit implement → update the living documents → review and fix → pull
request into `develop` → merge (bring the branch up to date with `develop`, stamp with `npm run specs:stamp` when the
branch has fragments, let CI run, merge; see "Merging several branches"). The issue is assigned when work starts. The
feature map is updated at the merge: the
card says merged, waiting for release. The agent asks the user when it cannot reach the roadmap or the feature map.
Small changes follow the CMS flow without the Spec Kit steps.

**CMS release workflow.** Five steps, meant to run once each working day. A release starts only when the person asks
for it: no agent opens a release pull request on its own. When `develop` has merged work since the last release and no
hold is recorded, the session says so, at most once a working day, and waits. Step 2 is where the release's checks run,
in full, once for the whole release:

1. Open a pull request from `develop` into `main` that lists the issues it carries as
   `Closes curiouslearning/cl-cms-express-api#n` lines and has a place for the two check results of step 2.
2. It gets a light final review, and its checks run: (a) CI on the release pull request, whose `verify` job runs
   `npm run specs:check -- --require-stamped`, so a fragment not stamped or a count that differs from the code cannot
   reach `main`; (b) one full local run of `develop` in Docker (`CI=true npm run verify` in the gate container,
   `env.README.md` section 5), started when the pull request opens. The session that opened the release pull request
   runs (b) and writes both results in its description.
3. A person says yes or no, with the two results in front of them. No is a valid answer: on no, the pull request is
   closed with the reason, and the next working day starts again.
4. It merges into `main` with a merge commit. This publishes the image and opens a pin pull request on
   cl-cms-infra-tofu; when that pull request merges, the live (test) server is deployed. Then someone confirms the pin
   pull request merged and the server came up.
5. The carried issues close on the merge into `main`, through their `Closes` lines (`main` is the default branch), and
   the feature map is updated.

An issue closes only when its work is on `main`. At most one release pull request per repo is open at a time. Each
repo releases on its own. When a web change needs an unreleased API change, the API releases first, or the hold is
written on the feature map.

**Every part is releasable.** A multi-part issue is split only into parts that are each safe to release alone. When
that is not possible, the hold and its reason are written on the feature map, and no release opens until it lifts.

**Exploration workflow.** Six steps, for an issue that asks a question and ships no code: question → investigate
(reads and measures only) → findings → check by a second agent → a person decides (choosing nothing is valid) → record
(the findings on the issue, one new issue per chosen option, the feature map, then the issue is closed). No branch, no
feature folder, no code change.

**Branches.** A work branch is cut from `develop`, in its own git worktree, and named `<issue number>-<short-name>`.
Spec Kit creates no branch and assumes the main checkout, so the branch and its worktree are made first and Spec Kit
runs inside the worktree. The branch's pull request targets `develop`; only `develop` is merged into `main`. Merge
commits only; no squash, no rebase.

0. **Read** the relevant sections of the four living documents in `docs/specs/` (see "Living Specs (SDAD) and Spec
   Kit"). A request that conflicts with them is raised before any code is written.
1. **Specify** (`/speckit-specify`): write user stories with Given/When/Then acceptance criteria. These become the
   `it(...)` cases in the colocated spec files. Optionally run `/speckit-clarify` to resolve ambiguity; the agent
   answers its questions itself and records the answers in `spec.md`.
2. **Plan** (`/speckit-plan`): the plan's Constitution Check MUST confirm Principles I–IX, name the target
   `src/features/<feature>/` folder, and justify every new dependency (Principle IX).
3. **Tasks** (`/speckit-tasks`): the spec-writing (test) tasks come before the implementation tasks for each story. The
   final Polish phase MUST include one task per living document the change affects, and the tasks "Generate
   `test-plan.md`" and "Update `CHANGELOG.md`". Optionally run
   `/speckit-analyze` to check consistency; the agent answers its questions itself and records the answers in
   `spec.md`.
4. **Implement** (`/speckit-implement`): Red → Green → Refactor, **one commit per task** (see Delivery Artifacts).
   Each commit runs fast mode (see "Living Specs (SDAD) and Spec Kit"); there is no full local run at the end of the
   branch: CI on the pull request is its full run. Implementation may start as soon as tasks (and analyze, if run) are
   done; no human review stop is required (Principle VIII).
5. **Independent review**: once the branch's commits, living-document updates included, are in, and before it is
   pushed and its pull request into `develop` is opened, a reviewer separate from the author, started by the session
   that started the work, reviews the branch locally: it checks that every acceptance criterion in `spec.md` is met
   and has a test case, runs the fast-mode checks for what it reads, and reports any gap. Each finding becomes a task
   with its own commit on the same branch. The pull request description lists the findings and the commits that fixed
   them. Then the branch is pushed, and CI runs: one push for the reviewed work, rather than before and after the
   review; further pushes only fix CI, carry findings from the person's review, or are the stamp push at merge time
   (see "Merging several branches"). Findings from the person's review of the pull request (step 6) also become tasks
   with their own commits on the same branch, are added to the description's list, and are pushed together.
6. **Review**: a human reviews the PR or branch before it merges, checking that feature boundaries are respected,
   that no strictness was relaxed, that every acceptance criterion has a test case, that each commit maps to exactly
   one task, and that `test-plan.md` and `CHANGELOG.md` are up to date.

**CI on every pull request.** CI runs on pull requests into `develop` as well as into `main`. A pull request merges
only when its checks (`verify`, which first checks the spec documents with `npm run specs:check`, `ci-scripts`,
`workflows`, `image`) are green on its head. This is a rule people follow: GitHub does not enforce it on either
branch. Nothing is published or deployed from `develop`. CI on the pull request is the branch's one full run: no full
local run comes before the push. `verify` runs every gate of Principle IV, the `jest-axe` checks and the size budget
included, so no gate runs only locally. A red check is fixed on the branch, one commit per failure, and pushed again.
When the same check is still red after two fix pushes, or the failure is flaky or in the infrastructure, the agent
stops and tells the person. In full local mode the same gates have also passed locally at every commit.

**Merging several branches.** One at a time: merge `develop` into the branch, run `npm run specs:stamp` and commit its
result as the branch's last commit (see "Numbers at merge"), push, let CI run again, then merge. The stamp commit is
the one commit allowed after the review, made when the branch is brought up to date for merging. It is not a task
commit: its subject is `docs(<feature>): stamp the spec documents`, with no TaskID; its diff is mechanical (only what
the stamp writes) and needs no second review; it runs the gates of a documents-only commit and `npm run specs:check`.
The stamp takes only the branch's own fragments (the issue its name starts with) and refuses those of another issue
unless `--all` is passed, so a fragment left by another branch is never relabelled. What the stamp does not write (the
documents' prose, their tables' rows, the hand-kept counts) can still conflict; it is resolved by keeping both sides.
If `develop` moves before the merge, revert the stamp commit (`git revert`; no history is rewritten), merge `develop`
and stamp again.

## Delivery Artifacts

### One commit per spec task

Purpose: any single task can be rolled back cleanly, and a reviewer can read the work one task at a time.

- Each task in `tasks.md` is delivered as **exactly one commit**. Do not bundle several tasks into one commit, and do
  not spread one task's original delivery over several.
- Each task commit MUST stand on its own and be revertable: `git revert <sha>` undoes exactly that one task and
  nothing else, and leaves the other tasks intact. Unrelated changes (drive-by refactors, formatting of untouched
  files, other tasks' work) MUST NOT ride along in a task commit.
- A task commit contains the task's code, its tests, and the `[X]` update for that task in `tasks.md`. At **every**
  commit, lint, typecheck and the spec files of the folders it touches pass (fast mode, the default; see "Living Specs
  (SDAD) and Spec Kit"). Every quality gate (Principle IV) is green in CI on the branch's pull request, and locally at
  every commit in full local mode.
- Task commits MUST NOT be squashed, reordered, amended or otherwise rewritten before human review. Pull requests
  merge with a merge commit; no squash, no rebase.
- A defect found after a task is committed MUST be fixed as a **new task**: append it to `tasks.md` with the next
  free task ID, name the task it fixes in its description (for example
  `T041 Fix T014: clamp the counter at maximum on paste`), and deliver it as its own commit under the new ID (for
  example `fix(counter): T041 clamp at maximum on paste`). That commit follows every rule above: it stands alone, it
  is revertable, and it holds the fix, its tests and the new task's `[X]`. A fix MUST NOT be committed under the
  original task's ID, and the original task's entry and `[X]` stay as they are.
- Commit messages follow Conventional Commits and cite the task ID and feature:

  ```text
  <type>(<feature>): <TaskID> <imperative summary>

  <optional body: what and why>

  Spec: specs/<###-feature>/tasks.md#<TaskID>
  ```

  Example: `feat(counter): T014 disable increment at maximum`.
  Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `build`, `ci`, `perf`, `style`. The stamp commit (see
  "Merging several branches") is not a task commit and has no TaskID.
- Spec artifacts (`spec.md`, `plan.md`, `tasks.md`) are committed as a `docs(<feature>): ...` commit before the first
  task commit.

### `test-plan.md` (generated when a feature is done)

- When all tasks in a feature are complete, generate `specs/<###-feature>/test-plan.md` from
  `.specify/templates/test-plan-template.md`. This is the feature's last task.
- It MUST contain: scope and out-of-scope, a traceability matrix (user story → acceptance criterion → spec file →
  test name), test types and environments, manual and exploratory test checklists for anything automation
  doesn't cover (visual, cross-browser, assistive technology), coverage results from `npm run test:coverage`, the
  results of the latest full run (CI's `verify` on the pull request, or a full local run), known gaps and risks, and a
  sign-off.
- Every acceptance criterion in `spec.md` MUST appear in the traceability matrix. Any criterion without an automated
  test must be justified there.

### `CHANGELOG.md`

- The repo-root `CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
  [Semantic Versioning](https://semver.org/).
- Every feature adds entries under `## [Unreleased]`, grouped as `Added`, `Changed`, `Deprecated`, `Removed`,
  `Fixed` and `Security`, with a link to the feature's spec folder. Write entries for users, not as a commit dump.
- On release, `[Unreleased]` becomes `## [x.y.z] - YYYY-MM-DD` and the `version` in `package.json` is bumped to match.
- Dependency additions and removals, and constitution amendments, are always recorded.

## Living Specs (SDAD) and Spec Kit

- **Two kinds of spec.** The four documents in `docs/specs/` (`PRD.md`, `DEVSPEC.md`, `UISPEC.md`, `TESTSPEC.md`)
  describe the whole product as built and are the source of truth for its behaviour. A `specs/<###-feature>/` folder
  is the working paper for one change. Its spec governs the work while the change is being built; once the change
  merges, the four documents are the record and the folder is history. A merged folder MUST NOT be edited to follow
  later changes.
- **Read first.** Before `/speckit-specify`, read the sections of the four documents the change touches, starting
  from the PRD's list of requirements the web app delivers.
- **Requirement ids.** `spec.md` names the requirement ids (R-01…) it touches. The requirements for the whole CMS are
  written once, in the API repository's `docs/specs/PRD.md`; new behaviour gets the next free id there, and this
  repository's `PRD.md` lists it. Ids, section numbers and screen ids (S1…) are never renumbered; a removed section
  keeps its heading with a one-line note.
- **Document updates are tasks.** The Polish phase of `tasks.md` has one task per living document the change affects,
  each its own commit: the body of the document and its change-log fragment `docs/specs/changes/<issue>-<document>.md`
  (lines `- <author> — <one sentence>`, no date); a TESTSPEC section 7 entry (the branch's full run) is the fragment
  `<issue>-testspec-7.md` (`**<title>.** <text>`, no date). The branch does not edit the `**Status:**` version, the
  `**Last updated:**` date, the `**Trace targets:**`, the TESTSPEC's section 3 counts, section 7 or the change log by
  hand. The TESTSPEC's per-section counts (sections 8 onwards) are still written by hand. The documents are updated in
  the same pull request as the code, never in a follow-up.
- **Numbers at merge.** When a branch is brought up to date for merging, after `develop` is merged into it, the agent
  runs `npm run specs:stamp` (`-- --dry-run` shows the changes first) and commits the result as the branch's last
  commit: each document with fragments gets its next version, the date (today in UTC), and the fragments' lines in
  its change log (`- YYYY-MM-DD — <author> — <one sentence>`), and its section 7 entries at the top of section 7,
  dated; its trace targets and, for the TESTSPEC, section 3's counts are written from the documents and the code; the
  fragments are removed. A document without a fragment is not changed (every change to a living document carries its
  change-log line), so counts that would change with no TESTSPEC fragment are refused. CI does not write to branches;
  `verify` runs `npm run specs:check`, which fails on a malformed fragment, on counts that differ from the code (unless
  a TESTSPEC fragment is pending) and, on a branch with any fragment, on any document whose Status line or change log
  was edited by hand; into `main` it refuses any fragment left. A branch started before this rule that already edited a
  version or a change log by hand finishes under the old rule: it resolves the documents by hand when it merges
  `develop` (the higher version, every change-log line), adds no fragments and does not stamp: it writes the counts by
  hand, as `npm run specs:check` gives them. The script never renumbers sections or requirement ids.
- **Pull request description.** It lists the changes per document under **Added** and **Removed** (**Changed** only
  where a rewrite is not a clean add or remove), gives each change-log line, and names every untouched document as
  "unchanged".
- **Small changes.** Typo fixes, dependency patches, config tweaks and documentation-only changes need no feature
  folder. They keep the commit rules that do not depend on `tasks.md` (one concern per commit, Conventional Commits,
  the issue number in the body), they still need a `CHANGELOG.md` entry, and they still update the living documents
  when they change what those documents say.
- **Folder numbers.** A feature folder takes the number of its GitHub issue, padded to three digits (`specs/044-…`
  for issue #44; pass `--number 44` to `/speckit-specify`). Issues for the API and the web app are both kept in
  `curiouslearning/cl-cms-express-api`, so the two repositories use the same number for the same piece of work. One
  issue has one folder per repository. Folders up to `025` were numbered in sequence.
- **Fast mode.** The default. Before each commit: lint, typecheck and the spec files for the files the commit touches,
  with the line `Gates (fast mode): <what was run>` in the commit body. The spec files for the files it touches are
  the touched folder's own: `npx jest --maxWorkers=2 <folder>` for every `src/features/<name>` touched, and for any
  other file its own folder (`src/shared/ui`, `src/shared/api/http`, `src/app/layout`, `src/build`, …; Jest takes its
  subfolders too); a `scripts/*.mjs` file runs the specs of the `src/build` module it runs. A change to
  `.github/workflows/` also runs `src/app/workflows.spec.ts`; to `Dockerfile`, `docker/` or `.dockerignore`,
  `src/app/webImage.spec.ts`; to `package.json` or `jest.config.js`, `src/app/gates.spec.ts`. Any change under `src/` also runs the specs that read the whole source tree, whichever folder it is in: `src/app/styling.spec.ts`, `architecture.spec.ts`, `fonts.spec.ts`, `startup.spec.ts` and `indexHtml.spec.ts`. `--findRelatedTests` is
  not used: a shared file's related specs are half the suite (specs/143-spec-numbers-fast-flow, research R2); effects
  across folders are CI's to catch. A commit that changes only documents runs lint and the tests that read those
  documents (`src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts`). Every other commit rule holds.
  There is no full local run at the end of the branch: CI on the pull request is the full run, and the release's
  check step runs `npm run verify` locally once (see "CMS release workflow"). **Full local mode** stays available when a
  person asks for it (for example when CI is down): `CI=true npm run verify` then passes locally before every commit.
- **Agents.** Plans and task lists live in the feature folder only. Orchestration tools (for example
  oh-my-claudecode) supply the agents that write, review and verify; their own planning workflows and plan files are
  not used in this repository.
- **Machine load.** Up to five agents at once. Each runs one test, typecheck, lint or build process at a time, in the
  foreground, with Jest at two workers: run the gate as `CI=true npm run verify` (`jest.config.js` gives Jest two workers
  when `CI=true` and `GITHUB_ACTIONS` is unset, and one fewer than the CPUs, from two to four, on a GitHub runner), and pass `--maxWorkers=2` to a direct `npx jest` run. A full local run (the release
  check, full local mode) is a heavy job; at most two heavy jobs run on the machine at once. Each runs in the gate
  container named `cl-cms-gates-web-<issue>` (`env.README.md` section 5); the heavy jobs running are those containers
  and the API's `cl-cms-gates-pg-*` ones (`docker ps --format '{{.Names}}'`), and a new one waits while two are up.
  Documents-only work never waits for a heavy-job slot.

## Governance

- This constitution supersedes other conventions in this repository. Where guidance conflicts, it wins.
- Amendments require a PR that updates this file, bumps the version, and records the change in the Sync Impact Report.
  - **MAJOR**: a principle is removed or redefined in a backward-incompatible way.
  - **MINOR**: a principle or section is added or materially expanded.
  - **PATCH**: wording is clarified with no semantic change.
- Every PR review verifies compliance. Any deviation must be justified in the plan's Complexity Tracking section.
- Runtime guidance for AI agents lives in `AGENTS.md`. Tool-specific files such as `CLAUDE.md` defer to it.

**Version**: 5.0.1 | **Ratified**: 2026-09-30 | **Last Amended**: 2026-12-19

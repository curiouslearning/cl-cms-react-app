# Implementation Plan: Environment pipeline (the app's part)

**Branch**: `chore/env-pipeline` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md) | **Tasks**: [tasks.md](./tasks.md)

## Summary

`ci.yml` keeps 011's checks and adds `image` (the spec 012 web image, built, not pushed). On a push to `main`,
`publish-image` (Environment `test`, keyless Google login) runs `scripts/ci/publish-image.sh`, which builds the image
once per commit, pushes `web:<sha>` and records its digest. `request-test-deploy` then runs
`scripts/ci/request-test-deploy.sh`, which clones cl-cms-infra-tofu and runs its `propose-pin.sh web` to open the pin
pull request. `dev.yml` is a fail-closed placeholder. Firebase Hosting, release-please and CircleCI go. The design,
and why the pins live in cl-cms-infra-tofu, are in cl-cms-infra-tofu `docs/ENV-PIPELINE.md` (sections 1, 2.2, 2.4).

## Technical Context

**Language/Version**: GitHub Actions YAML, Bash (`scripts/ci/`), TypeScript Jest specs.

**Primary Dependencies**: no new npm dependency. Actions pinned by commit SHA: `actions/checkout`,
`actions/setup-node`, `google-github-actions/auth`, `google-github-actions/setup-gcloud`.

**Testing**:

- `scripts/ci/test-ci.sh` runs both scripts against fake `docker` and `gcloud` (in `ci-scripts`).
- `src/app/workflows.spec.ts` (Jest, in `npm run verify`) checks the workflows' structure: triggers, `needs`,
  Environments, permissions, concurrency, which job logs in, the dev placeholder, and that Firebase and CircleCI are
  gone. It mirrors cl-cms-express-api `src/shared/runtime/__tests__/workflows.service.feature`, in this repo's plain
  Jest style (no Gherkin here).
- `src/app/webImage.spec.ts` keeps the headers and Node version that `firebase.json` and `.circleci/config.yml` used to
  hold.
- actionlint 1.7.12 and zizmor in the `workflows` job (syntax and security).

**Reading YAML without a dependency (Principle IX)**: `yaml` and `js-yaml` are only transitive here (old majors under
babel and emotion tooling), so importing them would depend on someone else's tree. Adding `yaml` as a dev dependency
was the alternative; it isn't needed for two small files with a fixed shape. `src/test/workflowYaml.ts` reads the block
YAML subset the workflows use (mappings, sequences, `|` scalars, flow `[a, b]` and `{}`, quoted and plain scalars,
comments) and throws on anything else (tabs, anchors, aliases, tags, `>` scalars, documents), so an unsupported
construct fails the test instead of being misread. The spec covers it with its own cases.

**Constraints**: GitHub Actions only; only test is ever built for; no login outside `publish-image`; every commit
passes `npm run verify`, `bash scripts/ci/test-ci.sh`, `bash scripts/ci/build.sh test` and actionlint.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | The spec and the YAML reader are strict TypeScript, no `any`. ✅ |
| II. Feature architecture | No app code. CI files under `.github/` and `scripts/ci/`; repo-level specs in `src/app/`, as `webImage.spec.ts`. ✅ |
| III. Tests | Each acceptance scenario maps to a Jest case or a `test-ci.sh` case (test-plan.md). ✅ |
| IV. Green build | The gates above at every commit. ✅ |
| V–VII | No UI or bundle change. ✅ |
| VIII. Spec-driven | This folder: spec, plan, tasks, test-plan; one commit per task. ✅ |
| IX. Dependencies | None added (see "Reading YAML" above). ✅ |

## Project Structure

```text
.github/workflows/ci.yml           checks; publish-image → request-test-deploy on push to main
.github/workflows/dev.yml          dev placeholder, fails closed
scripts/ci/publish-image.sh        web:<sha> once per commit, digest to image-ref
scripts/ci/request-test-deploy.sh  clone cl-cms-infra-tofu, propose-pin.sh web
scripts/ci/test-ci.sh              cases for both, with fakes
src/app/workflows.spec.ts          workflow structure (Jest)
src/test/workflowYaml.ts           the YAML subset reader the spec uses
docs/deploy.md                     how a change reaches test
```

## Complexity Tracking

None.

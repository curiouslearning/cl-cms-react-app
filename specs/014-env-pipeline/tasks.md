# Tasks: 014-env-pipeline

**Input**: cl-cms-infra-tofu `docs/ENV-PIPELINE.md` and `specs/004-env-pipeline/tasks.md` (the design and the infra
side: the pin pull request, the VM deploy, `mark-tested`). CI only: no product code or product test changes. Twin of
cl-cms-express-api `specs/018-env-pipeline`.

Branch `chore/env-pipeline`: `012-web-image` at `fa89a42` (the web revision test runs, with the Dockerfile), plus a
merge of `011-github-actions` (the GitHub Actions base). GitHub Actions only; only test builds or deploys. One commit
per task; `npm run verify` and `bash scripts/ci/test-ci.sh` pass before each. An earlier CircleCI draft is kept as
`chore/env-pipeline-circleci` (superseded, not to be merged).

- [X] T001 This task list
- [X] T002 Remove 011's Firebase Hosting and release-please flows: `deploy.yml`, `release.yml`, `develop.yml`,
      release-please config and manifest, `scripts/ci/{deploy,smoke,hosting-release,release-bundle,check-release,changelog}.sh`,
      their `lib.sh` helpers and `test-ci.sh` cases; CI on pull requests into `main`; Dependabot targets `main`; the
      CircleCI workflow switched off (`when: false`; the file stays, `src/app/webImage.spec.ts` reads it)
- [X] T003 `scripts/ci/publish-image.sh` (`web:<sha>` in cms-test mode, built once per commit, digest recorded) and
      `request-test-deploy.sh` (clone cl-cms-infra-tofu, run its `propose-pin.sh web`); cases in `test-ci.sh`
- [X] T004 Workflows: `ci.yml` gains `image` (the web image, built, not pushed) and, on push to `main`,
      `publish-image` (Environment `test`, keyless) → `request-test-deploy`; `dev.yml` fail-closed placeholder;
      `docs/deploy.md` and `CHANGELOG.md`
- [X] T005 Follow-up 1: `src/app/webImage.spec.ts` reads the Node version from `ci.yml`'s `NODE_VERSION`; delete
      `.circleci/config.yml`; drop the remaining CircleCI mentions (README, env.README, docs/deploy.md, Dockerfile,
      `ci.yml`, `jest.config.js`, `lib.sh`, `.gitattributes` comments)
- [X] T006 Retire Firebase Hosting's config: `src/app/webImage.spec.ts` pins the four security headers itself instead
      of reading `firebase.json`; delete `firebase.json` and `src/app/hosting.spec.ts` (Hosting-only checks; the web
      image's behaviour is covered by `webImage.spec.ts` and `check-server.mjs`); drop the `.firebase*` ignores and
      the Hosting mentions (env.README §3, docs/deploy.md, Caddyfile, `.env.cms-test`, `.env.example`, `lib.sh`,
      `createApi.spec.ts`, CHANGELOG)
- [X] T007 QA fix (constitution Principle VIII): `spec.md` and `plan.md` for the app's part of the pipeline, citing
      cl-cms-infra-tofu `docs/ENV-PIPELINE.md` for the cross-repo design
- [X] T008 QA fix (coverage gap): `src/app/workflows.spec.ts` checks the workflows' structure (publish-image,
      request-test-deploy, the dev placeholder, the only Google login, Firebase and CircleCI gone), mirroring
      cl-cms-express-api `src/shared/runtime/__tests__/workflows.service.feature`; `src/test/workflowYaml.ts` reads the
      YAML subset without a new dependency (plan.md)
- [X] T009 Fix T003: `scripts/ci/publish-image.sh` cites ENV-PIPELINE.md open decision 6 (one web image), not 7
- [X] T010 Delivery: `test-plan.md` (every acceptance criterion traced to its tests, gate results) and `CHANGELOG.md`

**Follow-up for cms-app-dev** (product test; not changed here):
1. Done in T005. `src/app/webImage.spec.ts` ("builds with the Node version CI uses"): read the version from
   `.github/workflows/ci.yml`'s `NODE_VERSION: '22.23.3'` instead of `.circleci/config.yml`'s `cimg/node:22.23.3`, then
   delete `.circleci/config.yml`.
2. When prod is built (cl-cms-infra-tofu docs/ENV-PIPELINE.md, decision 6): `.env.cms-prod` to same-origin (empty
   `VITE_API_BASE_URL`), so the tested `web` image is the prod image.
- [X] T011 `ci.yml` follows cl-cms-infra-tofu 004 T009/T013: `publish-image` logs in as the publisher
      (`GCP_PUBLISHER_SERVICE_ACCOUNT`, registry writer only); `request-test-deploy` checks out with `fetch-depth: 0` and
      passes `GITHUB_TOKEN`, so `propose-pin.sh` can refuse a commit that is not main's tip or is older than the pin
      (made by devops on `chore/env-pipeline-publisher` while T008-T010 were in progress; merge it into `chore/env-pipeline`)
- [X] T012 Follow T011 in the spec and its checks: `workflows.spec.ts` asserts the publisher login
      (`GCP_PUBLISHER_SERVICE_ACCOUNT`) and `request-test-deploy`'s `fetch-depth: 0` and `GITHUB_TOKEN` (still
      `contents: read`); `spec.md` US1-1, US2-1 and `test-plan.md` updated
- [X] T013 `docs/deploy.md` names the publisher variable as `ci.yml` reads it (`GCP_PUBLISHER_SERVICE_ACCOUNT`, not `GCP_SERVICE_ACCOUNT`)
- [X] T014 `request-test-deploy` runs in Environment `test`, so `INFRA_REPO_TOKEN` is an Environment secret of `test` (main only), not a repo secret; `docs/deploy.md` updated
- [X] T015 Follow T014 in the spec and its check: `workflows.spec.ts` expects `request-test-deploy` in Environment `test` (still `contents: read`); `spec.md` US2-1 and the edge case, `test-plan.md` updated

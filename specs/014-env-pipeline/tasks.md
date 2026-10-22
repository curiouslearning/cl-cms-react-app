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

**Follow-up for cms-app-dev** (product test; not changed here):
1. Done in T005. `src/app/webImage.spec.ts` ("builds with the Node version CI uses"): read the version from
   `.github/workflows/ci.yml`'s `NODE_VERSION: '22.23.3'` instead of `.circleci/config.yml`'s `cimg/node:22.23.3`, then
   delete `.circleci/config.yml`.
2. When prod is built (cl-cms-infra-tofu docs/ENV-PIPELINE.md, decision 6): `.env.cms-prod` to same-origin (empty
   `VITE_API_BASE_URL`), so the tested `web` image is the prod image.

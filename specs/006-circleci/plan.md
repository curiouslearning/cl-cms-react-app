# Implementation Plan: CircleCI Pipeline and Firebase Hosting Deploys

**Branch**: `006-circleci` | **Date**: 2026-10-07 | **Spec**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Summary

Infrastructure only; no app code changes.

1. **Per-environment settings** (`.env.cms-test`, `.env.cms-prod`, R1) built by `scripts/ci/build.sh <test|prod>`,
   which unsets `VITE_*` from the shell, refuses local overrides and a non-`http` prod setting, builds with
   `--mode cms-<env>` and checks the baked-in values (R2).
2. **Hosting config** (`firebase.json`, target `app`): `dist`, SPA fallback, cache and security headers (R5).
3. **Deploy and smoke scripts**: `scripts/ci/deploy.sh <test|prod>` writes the WIF credential file (R4), applies the
   hosting target, re-checks the bundle and runs the pinned `firebase-tools` (R3); `scripts/ci/smoke.sh` checks the
   live site (R6). Shared helpers in `scripts/ci/lib.sh`.
4. **Pipeline** (`.circleci/config.yml`): `gates` (npm ci, verify, script syntax, both env builds), `deploy-test`
   (main), `hold-prod` → `deploy-prod` (tags) (R7).
5. **Docs**: `docs/deploy.md`, `env.README.md`, README link.

## Technical Context

**Language/Version**: Bash (CircleCI `cimg/node:22.23.3`, Git Bash locally), Node 22 for JSON writing; YAML, JSON
**Primary Dependencies**: none added to `package.json`; `firebase-tools@15.32.1` run via `npx` in deploy jobs only (R3)
**Testing**: no app behavior changes, so no new Jest specs. Verification is by running the scripts: `bash -n`, the
build guard's positive and negative cases, the Firebase Hosting emulator (pinned `firebase-tools`) serving `dist` with
the committed `firebase.json` while `smoke.sh` runs against it, and an offline check that the credential file is loaded
as an external account. Results go in `test-plan.md`.
**Performance Goals**: initial JS unchanged (≤ 150 kB gzip, gate 5)
**Constraints**: no secrets anywhere; no `set -x`; pinned image and tool versions; nothing is deployed from this
branch

## Constitution Check (v4.2.0)

| Principle | Status | Notes |
| --------- | ------ | ----- |
| I. Type safety | ✅ | No TypeScript changes; `tsconfig` untouched |
| II. Feature architecture | ✅ | No `src/` changes |
| III. Colocated specs | ✅ n/a | No app behavior; the scripts are verified by running them (test-plan) |
| IV. Gates | ✅ | CI runs `npm run verify`; it passes at every commit |
| V. UI / VI. Accessibility | ✅ n/a | No UI changes |
| VII. Performance | ✅ | Bundle unchanged; long-lived caching for hashed assets |
| VIII. Spec-driven | ✅ | This spec, plan, tasks; one commit per task |
| IX. Dependencies | ✅ | No `package.json` change; `firebase-tools` is a pinned CI tool via `npx` (R3), recorded in CHANGELOG |

`jest.config.js` gains `maxWorkers: 2` under `CI=true` only (R7); local behavior and strictness are unchanged.

## Project Structure

```text
.circleci/config.yml           # pipeline (T004)
.env.cms-test, .env.cms-prod   # committed build settings (T001)
.gitattributes                 # *.sh eol=lf (T001)
.gitignore                     # .firebase/, .firebaserc (T002)
firebase.json                  # hosting target app (T002)
scripts/ci/lib.sh              # shared helpers, pinned firebase-tools version (T001, T003)
scripts/ci/build.sh            # per-env build + guard (T001)
scripts/ci/deploy.sh           # WIF credential file + firebase deploy (T003)
scripts/ci/smoke.sh            # live checks (T003)
jest.config.js                 # CI worker cap (T004)
docs/deploy.md, env.README.md, .env.example, README.md   # docs (T001, T005)
scripts/ci/test-ci.sh          # self-tests of the settings reader and prod guard (T008)
.gitignore                     # ci-artifacts/ (T012)
```

## QA round 1

Defects D1–D5 and doc fixes become tasks T007–T014 (spec Clarifications, QA round 1; research R2, R5, R6, R8–R11).
No new dependency: Vite's `loadEnv` is already a dev dependency; shellcheck is a pinned CI tool, not a project
dependency.

## Complexity Tracking

None.

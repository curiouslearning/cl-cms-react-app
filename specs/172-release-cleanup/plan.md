# Implementation Plan: Cleanup after the 23 Dec release, web part

**Branch**: `172-release-cleanup-web` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

## Summary

Run the refresh script against the API's `develop` and commit its output; move two groups of tests out of
`src/app/a11y.spec.tsx` into files of their own; correct one comment.

## Technical Context

React 19, TypeScript strict, Jest 30 with Testing Library and `jest-axe`. No new dependency, route or API change.

## Constitution Check

- I. Strict types: no type changes.
- II. Features: test files in `src/app`, the shared helpers stay in `src/test/a11y.tsx`; one comment in `features/auth`.
- III. Tests first: no new behaviour, so no red step; the moved tests are compared by full name before and after.
- IV. Green build: fast mode per commit, CI on the pull request.
- V to VII. No UI, accessibility rule or start-up code changes.
- VIII. One commit per task.
- IX. No dependency. The script reads the API checkout's own `yaml`.

## Project Structure

```
src/test/contract/openapi-schemas.json              # regenerated
src/app/a11y.spec.tsx                               # 28 of the 56 tests stay
src/app/a11y.library.spec.tsx, a11y.forms.spec.tsx  # new: 17 and 11 tests, moved
src/test/a11y.tsx                                   # its comment names the new files
src/features/auth/model/permissions.ts              # a comment
```

## Complexity Tracking

None.

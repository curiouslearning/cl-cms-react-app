# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Project scaffold: React 19, TypeScript (strict), Vite 8.
- Styling with Tailwind CSS v4 and shadcn/ui (`Button` in `src/shared/ui`), with theme tokens in `src/index.css`.
- Gherkin-style testing with Jest, jest-cucumber, React Testing Library and user-event.
- Feature-driven folder structure with an example `counter` feature (4 scenarios).
- Spec Kit with the Claude Code integration (`/speckit-*` skills).
- Constitution v1.1.0: Principles I–IX, including Spec-Driven AI-Assisted Development and Dependency Discipline, plus
  the rules for delivery artifacts.
- `AGENTS.md` with the spec-driven workflow and dependency policy for AI agents.
- `.specify/templates/test-plan-template.md` for the per-feature test plan, which is generated when a feature is done.
- `npm run verify`, which runs lint, typecheck, test and build.

### Changed

- Project renamed from `cl-react-app` to `cl-cms-app`.
- The Spec Kit tasks template's Polish phase now ends with verify, changelog and test-plan tasks.
- Jest uses `babel-jest` instead of `@swc/jest`, because SWC's native binding couldn't load on Windows (a
  cache-directory permissions error).

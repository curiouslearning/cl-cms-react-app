# Research: Home page

## R1. One read, decoded like the other namespaces

- **Decision**: `CmsApi.home.summary()` sends `GET /api/home/summary` and decodes the whole answer with the
  `http/decode.ts` combinators; app problems reuse the language-apps `problem` decoder, so an unknown code is kept as
  `other`.
- **Rationale**: the issue decided one endpoint from the start; decoding keeps a malformed answer a clear error.
- **Alternatives**: calling the existing endpoints (3N + 4 calls; rejected by the issue).

## R2. The mock builds the summary from its own data

- **Decision**: `mock/home.ts` reads the mock database directly through small pure helpers exported from the
  library, UI text and revisions mocks (the library's per-language counts, the UI text audit, the live revision and
  the preview), `buildLanguageApps` and the requirements mock's `appCheck`. One `rt.call('signed-in', …)` wraps it, so
  latency, injected failures and the session check apply once.
- **Rationale**: follows the API's rules (section 38) and stays consistent with what the other mock pages show.
- **Alternatives**: calling the other mock namespaces (each call would add its own latency and consume injected
  failures); a fixed answer (would drift from the rest of the mock).
- Failed parts and an unavailable preview never occur in the mock; the page's tests stage those answers by replacing
  `api.home`.

## R3. Menu: an unlabelled first group

- **Decision**: `NAV_GROUPS` gains a first group `home` with `labelled: false`; its one item is "Home" (`/`). The
  sidebar shows an unlabelled group's list without a label; the breadcrumb of an item in an unlabelled group is the
  item alone. `/` matches only itself (not as a prefix of every path), in the breadcrumb and in the menu (`end`).
- **Rationale**: the canvas's menu has Home above the groups; keeping it a group keeps `navGroupsFor` and every test
  that walks groups unchanged in shape.
- **Alternatives**: a separate `NAV_HOME` constant (two code paths in the sidebar, breadcrumb and prefetch).

## R4. Where items lead

- **Decision**: as recorded in the spec's clarifications. A short check leads to Language assets
  (`?language=<code>`), which lists every app's check for the language, because the summary names the app by its app
  id only.
- **Alternatives**: parsing `<engine>[:<book>]::<lang>` from the app id to address the activity library (couples the
  page to the id's format).

## R5. Percentages and bars

- **Decision**: `Math.floor(part * 100 / whole)`; a thin bar (`rowDivider` track, `info.main` fill, `aria-hidden`)
  beside the percentage as text. No bar when there is no percentage.
- **Rationale**: rounding down never claims 100% early; the text carries the value for assistive tech.

## R6. Contract snapshot

- **Decision**: refresh `src/test/contract/openapi-schemas.json` from the API's `develop` (the commit of PR #126) and
  add `homeSummaryJson` to the fixtures, checked against `HomeSummary`.
- **Rationale**: the fixture check (spec 076) refuses a fixture the snapshot doesn't declare.

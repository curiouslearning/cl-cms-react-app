# Research: App Management

Decisions taken while planning spec 008. Each states the decision, why, and what else was considered.

## R1. Route prefix and endpoint paths

- **Decision**: the contract's paths sit under the API's existing `/api` prefix: `/api/apps…`,
  `/api/apps/:id/contents…`, and the public document at `/api/public/contents/:id`.
- **Rationale**: every existing client path (`/api/languages`, `/api/words`, …) and the API's router table
  (`src/app.ts`) use `/api`; the contract says "follow the existing route prefix" and builds the public URL from
  "API origin + prefix".
- **Alternatives**: unprefixed `/apps` (breaks the convention and the dev proxy, which forwards only `/api`).

## R2. The 422 problems in the error envelope

- **Decision**: `ApiError` gains `issues: readonly ValidationIssue[]` (`{ path: string; message: string }`, empty by
  default). The transport reads them, for any error status, from `error.errors`, else from `error.details`, when it is
  an array of `{ path, message }` records. A `path` array (Zod style) becomes a JSON pointer (`['Levels', 0]` →
  `/Levels/0`). For **422** the message stays the envelope's `message` (the problems are listed separately); other
  statuses keep today's "message: first detail" text (spec 007, T034).
- **Rationale**: the contract says "422 with `errors:[{path,message}]` inside the project's error envelope", while the
  envelope's existing extra field is `details`. Reading both keeps the client correct whichever the backend picks (the
  backend's draft spec 010 chose `details`, with `/` as the root's path). The UI lists the problems for a 422 only;
  other refusals already carry their first detail in the message. Root paths (`''` or `/`) show as `(document)`.
- **Alternatives**: a dedicated `ValidationFailedError` subclass (more types for the same data); parsing in the page
  (pages must not know the wire format).

## R3. Launch URL: one function, absolute even with a relative API base

- **Decision**: `buildLaunchUrl({ appUrl, apiBaseUrl, contentId, origin })` in `src/shared/api/launchUrl.ts`:
  `publicContentUrl = new URL(apiBaseUrl + '/api/public/contents/' + encodeURIComponent(contentId), origin).href`, then
  `appUrl + (appUrl.includes('?') ? '&' : '?') + 'content=' + encodeURIComponent(publicContentUrl)`. Both API
  implementations expose it as `appContents.launchUrl(appUrl, contentId)` with their base URL and
  `window.location.origin`; the page calls `window.open(url, '_blank', 'noopener,noreferrer')`.
- **Rationale**: only the API layer knows the base URL (`createApi`); keeping the formula in one pure function makes it
  testable without a browser, and the API seam keeps pages unaware of the mode. `new URL(relative, origin)` resolves
  `''` or `/cms-api` bases to absolute URLs; absolute bases ignore `origin`.
- **Mock mode**: `createApi` passes `VITE_API_BASE_URL` to the mock too, so a launch builds the same address it would
  in HTTP mode. No server holds the mock's documents, so the launched app can't fetch them (it shows its own error
  screen) unless a real API answering at that address has a content with the same id. Documented in README and
  quickstart.
- **Alternatives**: a `data:` URL holding the document (works cross-origin with `fetch`, but URLs of up to 2 MB are not
  practical and the launched address would differ from production); a `blob:` URL (the app's origin can't read it).

## R4. A JSON editor that stays responsive with 2 MB

- **Decision**: an MUI `OutlinedInput` with `multiline` and a **fixed** `rows` count (MUI then renders a plain
  `<textarea>`, without the autosize shadow element that re-measures the text on every change), **uncontrolled**
  (`defaultValue` + a ref): React doesn't re-render on keystrokes. The text is parsed only on Save. Monospace, no spell
  check, no syntax highlighting. "Load from file" sets the textarea's value from `file.text()`. An edited content's
  document is shown with `JSON.stringify(data, null, 2)` once, on load.
- **Rationale**: a controlled 2 MB string re-renders the form per keystroke, and autosize copies the text into a
  hidden textarea per keystroke; both are proportional to the document size.
- **Alternatives**: a code editor library (new dependency, large); syntax highlighting (slow on big texts, explicitly
  optional).

## R5. Reading and checking a schema file in the browser

- **Decision**: pure `readSchema(text)` in `features/apps/model/appRules.ts` → `{ ok: true, schema, version }` or
  `{ ok: false, problem }`, with problems "The file isn't valid JSON: <parser message>", "The schema must be a JSON
  object", "The schema has no string \"x-schema-version\"". The field reads the file with `file.text()`.
- **Rationale**: the spec requires the version shown before saving; the server compiles the schema and remains the
  authority (its 400 is shown as is).
- **Alternatives**: compiling the schema in the browser with Ajv (new dependency, duplicates the server).

## R6. Schema download

- **Decision**: `Blob([JSON.stringify(schema, null, 2)], { type: 'application/json' })`, `URL.createObjectURL`, a
  temporary `<a download>` clicked programmatically, then `URL.revokeObjectURL`. File name
  `<slug(app name)>-schema-<version>.json` (slug: lower case, runs of non-alphanumerics → `-`, trimmed; `app` if empty).
- **Rationale**: no server endpoint needed (the schema is already loaded); works in every evergreen browser.

## R7. Language filter in the address

- **Decision**: `useSearchParams`; the filter's value is `searchParams.get('lang') ?? ''` (`''` = all), changes use
  `replace` so the back button isn't filled with filter steps. The list is fetched with the server's `lang` filter
  (`listContents(appId, lang)`). An unknown code still appears as an option (by its code). "New content" carries the
  filter's language (`/apps/:id/contents/new?lang=sw`), which preselects it.
- **Alternatives**: filtering client-side (the contract provides the server filter; fine either way, the server one
  keeps lists small).

## R8. The mock's validation (realistic 422 without a JSON Schema validator)

- **Decision**: the mock checks only what it can without Ajv and answers like the backend's draft (spec 010): a
  document that isn't a JSON object → 400 ("data must be a JSON object"); each missing root `required` property →
  422 issue `{ path: '/', message: "must have required property '<name>'" }`; with `additionalProperties: false` at
  the root, each extra root property → `{ path: '/', message: "must NOT have additional properties (<name>)" }`; a
  root property whose schema says `type: string|boolean|array|object|integer|number` and whose value has another type
  → `{ path: '/<name>', message: 'must be <type>' }`. Message: "Content does not match the app's schema (<n>
  problems)". An app schema that isn't an object or has no string `x-schema-version` → 400.
- **Rationale**: the brief asks for a realistic 422 for at least invalid/empty data, so the error UI can be exercised;
  full validation belongs to the server.

## R9. Seed fixtures

- **Decision**: two JSON files in `src/shared/api/mock/fixtures/`: `ftm-content-schema.json` (byte copy of
  `ftm-cms/content-schema.json`, commit de2234a1, `x-schema-version` 1.0.0) and `ftm-english-starter.json` (every
  top-level field of `FeedTheMonsterJS/lang/english/ftm_english.json` with `Levels` cut to its first three entries).
  `seed.ts` imports them statically; the mock chunk is lazy, so they don't touch the start-up bundle. Seed ids:
  app `app-ftm`, content `ac-ftm-en-starter`; language `en` (the languages fixtures' English code).
- **Rationale**: the brief forbids reading across repos at runtime; JSON files can be diffed against their sources.

## R10. Routes and role gating

- **Decision**: `/apps` (all), `/apps/new` and `/apps/:id/edit` behind `RequireRole requires="admin"`, `/apps/:id`
  (all), `/apps/:id/contents/new` behind `RequireRole requires="editor"`, `/apps/:id/contents/:contentId` (all;
  read-only for contributors, like words). Mock access levels: app writes `admin`, content writes `editor`, reads
  `signed-in`.

## R11. What a content save sends

- **Decision**: create sends `{ name, langCode, data }`; update sends all three as well, so every save re-validates the
  document and stamps the app's current schema version (the way to clear "Outdated"). App edits send only changed
  fields, and `schema` only when a new file was picked.

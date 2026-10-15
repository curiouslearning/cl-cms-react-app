# Research: App Management

Decisions taken while planning spec 008. Each states the decision, why, and what else was considered. R12–R20 were
added for contract v2 (schema discovery and reload, the schema-driven content form); R4, R5, R8 and R11 note what v2
changed.

## R1. Route prefix and endpoint paths

- **Decision**: the contract's paths sit under the API's existing `/api` prefix: `/api/apps…`,
  `/api/apps/:id/contents…`, and the public document at `/api/public/contents/:id`.
- **Rationale**: every existing client path (`/api/languages`, `/api/words`, …) and the API's router table
  (`src/app.ts`) use `/api`; the contract says "follow the existing route prefix" and builds the public URL from
  "API origin + prefix".
- **Alternatives**: unprefixed `/apps` (breaks the convention and the dev proxy, which forwards only `/api`).

## R2. The 422 problems in the error envelope

- **Decision**: `ApiError` gains `issues: readonly ValidationIssue[]` (`{ path: string; message: string }`, empty by
  default). The transport reads them, for a **422**, from `error.errors`, else from `error.details`, keeping the entries
  that are `{ path, message }` records. A `path` array (Zod style) becomes a JSON pointer (`['Levels', 0]` →
  `/Levels/0`). For **422** the message stays the envelope's `message` (the problems are listed separately); other
  statuses keep today's "message: first detail" text (spec 007, T034).
- **Rationale**: the contract says "422 with `errors:[{path,message}]` inside the project's error envelope", while the
  envelope's existing extra field is `details`. Reading both keeps the client correct whichever the backend picks (the
  backend's draft spec 010 chose `details`, with `/` as the root's path). The UI lists the problems for a 422 only;
  other refusals already carry their first detail in the message. Root paths (`''` or `/`) show as `(document)`.
- **Alternatives**: a dedicated `ValidationFailedError` subclass (more types for the same data); parsing in the page
  (pages must not know the wire format).

## R3. Launch URL: one function, absolute even with a relative API base

> **Superseded by the amended contract (QA round 1, T020)**: the API returns each content's `publicUrl` and the
> frontend never builds the public address. `buildLaunchUrl(appUrl, publicUrl)` parses the app URL with `URL` and
> `searchParams.set('content', publicUrl)`, keeping other parameters and the hash. `appContents.launchUrl` is gone
> from the API interface; the mock alone builds `publicUrl` (as the server does), from `VITE_API_BASE_URL` and the
> CMS's origin. The decision below is kept for history.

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
- **v2**: this textarea is now the document editor's **JSON tab** (R18); the Form tab is R14–R16.

## R5. Reading and checking a schema file in the browser

- **Decision**: pure `readSchema(text)` in `features/apps/model/appRules.ts` → `{ ok: true, schema, version }` or
  `{ ok: false, problem }`, with problems "The file isn't valid JSON: <parser message>", "The schema must be a JSON
  object", "The schema has no string \"x-schema-version\"". The field reads the file with `file.text()`.
- **Rationale**: the spec requires the version shown before saving; the server compiles the schema and remains the
  authority (its 400 is shown as is).
- **Alternatives**: compiling the schema in the browser with Ajv (new dependency, duplicates the server).
- **v2**: the file is the fallback; by default the API loads the schema from the app (R17). Ajv now ships for the
  content form (R14), but the app form still only reads `x-schema-version`: the server compiles the schema and its
  400 is shown as is.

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
  the root, each extra root property → `{ path: '/', message: 'must NOT have additional property "<name>"' (the API's wording, T025) }`; a
  root property whose schema says `type: string|boolean|array|object|integer|number` and whose value has another type
  → `{ path: '/<name>', message: 'must be <type>' }`. Message (the API's words): "Content does not match the app schema <version> (<n>
  problems)". An app schema that isn't an object or has no string `x-schema-version` → 400.
- **Rationale**: the brief asks for a realistic 422 for at least invalid/empty data, so the error UI can be exercised;
  full validation belongs to the server.
- **v2**: the content form now validates in the browser before sending (R15), so in mock mode the mock's 422 is only
  reached when the browser couldn't compile the schema; the 422 display and field mapping are covered by tests that
  make the API answer 422.

## R9. Seed fixtures

- **Decision**: two JSON files in `src/shared/api/mock/fixtures/`: `ftm-content-schema.json` (byte copy of
  `ftm-cms/content-schema.json`, commit 6e50ea5d, `x-schema-version` 2.0.0, LF bytes, sha256 e9f06506…691dc0; re-synced
  from 1.0.0 by T017) and `ftm-english-starter.json` (every
  top-level field of `FeedTheMonsterJS/lang/english/ftm_english.json` with `Levels` cut to its first three entries).
  `seed.ts` imports them statically; the mock chunk is lazy, so they don't touch the start-up bundle. Seed ids:
  app `40000000-0000-4000-8000-000000000001` (the API seed's id, T023), content `50000000-0000-4000-8000-000000000001`; language `en` (the languages fixtures' English code).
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
- **v2**: app create sends `{ name, url }` without `schema` unless a file was uploaded; app edits follow R17.

## R12. Where an app's schema lives (contract v2 §4)

> **Amended (QA round 1, T021)**: the base also loses its userinfo, and a last path segment containing a `.` (a file
> such as `index.html`) is dropped instead of getting a `/`. An app URL with a username or password is refused in the
> form, as the API refuses it (400 on `url`).

- **Decision**: `schemaUrlFor(appUrl)` in `src/shared/api/schemaUrl.ts`: the app URL without query and hash, a `/`
  added to its path when missing, then `new URL('content-schema.json', base)`; `null` for anything but an absolute
  http(s) URL. The app form shows it under the URL ("The schema will be loaded from …"); the mock uses it for
  `App.schemaUrl`. The details page shows the server's `schemaUrl`, never a recomputed one.
- **Rationale**: the contract defines the derivation; the form needs it before the app exists.

## R13. Schema loading in the mock

- **Decision**: the mock runtime gets a `fetchSchema(schemaUrl)` option standing in for the API's server-side fetch.
  The default serves the seeded FTM schema for every address except hosts under `.invalid` (RFC 2606), which fail
  with "the host could not be reached". Failures and answers that aren't JSON objects become 422
  "Could not fetch the app schema from <schemaUrl>: <reason>" (the API's words); a loaded schema without a string `x-schema-version` is 400,
  as for an upload. `schemaFetchedAt` is set on a successful load and cleared when a file replaces the schema; the
  seeded app keeps `null` (contract: "the mock seed's FTM app is unaffected").
- **Rationale**: the brief allows the mock's reload to return the seeded schema; a predictable failing host lets the
  error path be tried by hand and in tests.

## R14. The Form tab: react-jsonschema-form with the MUI theme and an Ajv 2020 validator

- **Decision**: `@rjsf/core` + `@rjsf/mui` + `@rjsf/utils` + `@rjsf/validator-ajv8` 6.11 (peer range `@mui/material
  ^7 || ^9`, React ≥ 18) with `ajv` 8.20 imported directly for `ajv/dist/2020`. The form validator is
  `customizeValidator({ AjvClass: Ajv2020, ajvOptionsOverrides: { keywords: [{ keyword: 'x-schema-version',
  schemaType: 'string' }] } })`, one per app schema. Schemas given to rjsf lose their `$id` (rjsf's validator caches
  compiled schemas by `$id`, so a reloaded schema with the same `$id` would keep validating against the old one).
  rjsf renders labels from `title` (else the property name) and help from `description`; its own error list is off
  (`showErrorList={false}`) and its submit button hidden: the page saves.
- **Loading**: the editor (rjsf, Ajv, ajv-formats, lodash parts, markdown-to-jsx and our editor code: 163 kB gzip in
  the production build) is its own lazy chunk, imported by the content form page only, behind a loading state and the
  section's error boundary. `fileText`, the one module the section and the editor share, has its own chunk group
  (`vite.config.ts`), so the editor's chunk doesn't import the section's chunk statically (gate 5).
- **Tests**: rjsf's CommonJS build imports MUI's default exports in Node mode and gets module objects, so Jest maps
  `@rjsf/*` to their ES builds and compiles them (and `@x0k/json-schema-merge`, ESM-only) with babel-jest
  (`jest.config.js`).
- **Alternatives**: a hand-written schema renderer (the brief names react-jsonschema-form; covering `$ref`, `anyOf`,
  `enum`, arrays and defaults by hand is far more code); JSON Forms (`@jsonforms/*`: also Ajv-based, but its MUI
  renderers target older MUI majors); `@rjsf/validator-ajv8`'s default Ajv (draft-07: the FTM schema is 2020-12).

## R15. Validating in the browser before sending

- **Decision**: `validateDocument(schema, document)` compiles the app's schema with its own `Ajv2020` instance
  (`strict: true`, `allErrors: true`, the `x-schema-version` keyword; the contract's server settings), once per schema
  object, and returns `ValidationIssue[]` in the server's shape: `path` = Ajv's `instancePath` (JSON Pointer),
  `message` = Ajv's message, with the offending property appended for `additionalProperties`
  (`must NOT have additional property "extra"`, the API's wording, T025). Save validates first; with problems nothing is sent and they are
  shown like the server's 422 (R16) under "The document has <n> problems". If the schema doesn't compile in the
  browser, the Form tab says so, the JSON tab still works and save sends the document unchecked.
- **Rationale**: one shape for browser and server problems means one display and one field mapping; compiling with the
  server's settings keeps the two verdicts aligned. The rjsf validator (R14) is configured for rendering (it is
  lenient) and reports rjsf's dotted paths, so it isn't used for the save check.
- **Cost**: compiling the FTM schema takes about 40 ms once; validating a 0.66 MB FTM document (150 levels) about
  2 ms afterwards.

## R16. Showing problems on the fields

- **Decision**: pure functions in `features/apps/model/documentIssues.ts`: parse a JSON Pointer (RFC 6901, `~1` → `/`,
  `~0` → `~`; `''` and `/` are the root); a problem "must have required property 'x'" moves to `<path>/x` so it shows
  on the missing field; a path *resolves* when every segment exists in the document (after that re-pointing, the
  last may be the missing required property); a field the form doesn't render simply shows nothing, the list still
  has the problem. Resolving problems become rjsf
  `extraErrors` (an `ErrorSchema` keyed by segment) of the form that owns them: the root form, or the collection item
  (R19) at `/<collection>/<index>`, re-rooted at the item. A closed item shows "<n> problems" on its header. Every
  problem, resolving or not, is listed as `path: message` (root as `(document)`) by
  `ValidationIssues`.
- **Alternatives**: rjsf's own `validate` on submit (dotted paths, only for what is mounted; the server's problems
  would still need mapping).

## R17. "Load from the app" on edit: PATCH, then reload

- **Decision**: the app form's schema choice is a radio group: "Load from the app" (default), "Upload a schema file"
  and, on edit only, "Keep the current schema". Create: `apps.create({ name, url })` or `{ name, url, schema }`. Edit:
  `apps.update(id, changedFields)` (+ `schema` for an upload), then for "Load from the app" `apps.reloadSchema(id)`.
  When the update succeeds and the reload fails, the form stays open with "Saved the name and URL, but the schema
  couldn't be loaded: <server message>. The app keeps schema <version>." (a second Save retries both; the PATCH is
  idempotent). After a successful save the details page opens and a toast names the schema version
  ("Feed The Monster saved, schema 2.0.0 loaded from the app").
- **Rationale**: the contract's PATCH doesn't load schemas and v2 adds a separate reload endpoint; two requests are
  the only contract-conformant way to make "load from the app on save" true on edit. "Keep" lets an admin rename an
  app whose host is down. A single atomic "PATCH and reload" would need a contract change (reported to the orchestrator
  as an open question, not invented).

## R18. Two tabs over one document

- **Decision**: the editor holds the document as a value (`unknown`) in React state. Form tab (default) and JSON tab
  (the R4 textarea, uncontrolled). Form → JSON writes `JSON.stringify(document, null, 2)` into the textarea; JSON →
  Form parses the text and refuses to switch on a parse error (the parser's message under the field). Save takes the
  form's document, or on the JSON tab the parsed text (parse errors as before). Only the active tab is mounted.
  "Load from file" switches to (or stays on) the JSON tab.
- **Rationale**: one source of truth with explicit hand-overs; the 2 MB textarea stays uncontrolled (R4).

## R19. Staying responsive with 1–2 MB: collections of separate forms

- **Measurements** (Node 22, rjsf 6.11, the full FTM English document: 0.66 MB, 150 levels): rjsf's
  `getDefaultFormState` over the document takes 73–111 ms, and rjsf runs it, plus a `structuredClone` of the whole
  form data, on **every change**. One rjsf form over the whole document would therefore spend 0.1 s (0.66 MB) to
  0.3 s (2 MB) per keystroke, whatever is collapsed.
- **Decision**: the document is split by the schema:
  - **Collections**: properties of the root object whose (`$ref`-resolved) schema is an array of objects (FTM:
    `Levels`). Each is a list of collapsible items (MUI `Accordion`, content mounted only while open, `unmountOnExit`),
    with Add, Remove, Move up and Move down; the header reads "<item title> <n>" (the item schema's title, else the
    list's; FTM 2.0.0: "Level 1", …) plus a problem count. An opened item is its own rjsf form over that item (schema = the item schema with the root's
    `$defs`/`definitions`), so a keystroke re-processes one level (a few kB), not the document.
  - **Root form**: one rjsf form over the root object without the collections.
  - **Inside a form**: rjsf's arrays use a custom `ArrayFieldItemTemplate` that makes every item collapsible (items
    that are objects or arrays start closed, scalars open) with rjsf's own add/remove/move buttons.
  - Not splittable (a root that isn't an object schema): one rjsf form for the whole document.
  - Item rows are memoised and keyed by stable generated keys (kept in step on add/remove/move and renewed when the
    document is replaced), so a change to one item re-renders one row (Constitution VII: memoisation justified by the
    measurement above).
- **Alternatives**: one rjsf form with collapsed arrays (still whole-document work per keystroke, above); debouncing
  rjsf's change handling (not supported by rjsf; typing would lag behind); virtualising the list (a new dependency;
  150 closed headers render quickly).

## R20. A new content's starting document

- **Decision**: `getDefaultFormState(validator, schema, undefined, schema)` from `@rjsf/utils` (the schema's `default`
  values, empty objects, arrays filled to `minItems`), computed once when `/apps/:id/contents/new` opens. A new
  collection item starts from the item schema's defaults the same way.
- **Rationale**: the contract asks for the schema's defaults; using the form generator's own computation keeps the
  starting document identical to what the form would build.

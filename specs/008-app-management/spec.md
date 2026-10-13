# Feature Specification: App Management

**Feature Branch**: `008-app-management`

**Created**: 2026-10-13

**Status**: Draft

**Input**: Orchestrator: "App management in the CMS frontend: a list of apps, app details with a saved content schema,
per-app contents filterable by language, JSON content editing with server validation errors, and launching an app in a
new tab with a selected content. Build against the cross-project contract (section 3 is the UI; section 2 and the seed
define the API) through the mock data layer, with the same seed."

The authoritative cross-project contract is copied verbatim to
[contracts/app-management-contract.md](./contracts/app-management-contract.md) (source:
`docs/app-management/contract.md`, draft v1, 2026-10-13).

## Clarifications

### Session 2026-10-13 (settled from the orchestrator's brief and the contract; no human questions were needed)

- Q: Who may do what? → A: Any signed-in role reads apps, schemas and contents and may launch a content. Only admins
  create, edit and delete apps. Editors (admin and user) create, edit and delete contents. Contributors see contents
  read-only. `/apps/new` and `/apps/:id/edit` show the existing not-authorized screen to non-admins;
  `/apps/:id/contents/new` shows it to contributors.
- Q: How is the schema provided? → A: As a `.json` file picked from disk. The page reads it in the browser and, before
  saving, shows its `x-schema-version`, or a clear error when the file isn't valid JSON, isn't a JSON object, or has no
  string `x-schema-version`. Saving is refused until a valid file is picked (on create) or while an invalid one is
  picked (on edit). The server stays the authority: its refusal (for example a schema that doesn't compile) is shown
  as it is.
- Q: Does editing an app require a new schema? → A: No. Without a new file the saved schema is kept; the edit page
  shows the current schema version.
- Q: How is the language filter remembered? → A: In the address (`?lang=<code>`), so a filtered view can be reloaded,
  bookmarked and shared. No `lang` means all languages. It is independent of the header's language picker.
- Q: When is a content "outdated"? → A: When the content's schema version differs from its app's current schema
  version (the content was last validated against another schema). The badge informs; it never blocks anything.
  Saving the content again re-validates it against the current schema.
- Q: What does "load from file" do? → A: It replaces the JSON editor's text with the picked file's text. Nothing is
  sent until the person saves.
- Q: What is sent when a content is saved? → A: Its name, language and the parsed JSON document. Text that isn't valid
  JSON is refused in the browser with the parser's message and nothing is sent. A server refusal of the document (422)
  is listed as `path: message` lines.
- Q: What does Launch open? → A: The app's URL in a new tab, with a `content` query parameter holding the absolute,
  URL-encoded address of the content's public document (`<API base>/api/public/contents/<id>`). The new tab gets no
  reference back to the CMS (`noopener,noreferrer`).
- Q: May an admin delete an app? → A: Yes, the contract offers it (admin, refused with 409 while the app still has
  contents); the app details page offers Delete to admins, with a confirmation, and shows the server's 409 message.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the apps the CMS manages (Priority: P1)

Anyone signed in opens "Apps" in the side navigation and sees every app (for example Feed The Monster) with its URL,
schema version, number of contents and when it last changed.

**Why this priority**: every other app task starts from this list.

**Independent Test**: in mock mode, sign in as any role, choose "Apps": Feed The Monster is listed with schema version
1.0.0 and 1 content.

**Acceptance Scenarios**:

1. **Given** any signed-in role, **When** the side navigation shows, **Then** it offers "Apps" (`/apps`).
2. **Given** the seed, **When** `/apps` opens, **Then** a table lists the apps sorted by name with the columns Name,
   URL, Schema version, Contents and Updated; each name links to `/apps/:id`.
3. **Given** an admin, **When** `/apps` opens, **Then** a "New app" link to `/apps/new` shows; other roles don't see it.
4. **Given** no apps exist, **When** `/apps` opens, **Then** the page says there are no apps yet.
5. **Given** the apps can't be loaded, **When** `/apps` opens, **Then** the error shows with a way to try again.

---

### User Story 2 - Register and edit an app (Priority: P1)

An admin registers an app by giving it a name, its URL and its content schema (a JSON Schema file). Before saving they
see which schema version the file declares. Later they can rename the app, change its URL or upload a new schema
version, and delete an app that has no contents.

**Why this priority**: without an app and its schema there is nothing to store contents for.

**Independent Test**: as admin, create "Demo" at `https://demo.example.org/` with a schema file declaring
`x-schema-version` 2.0.0, then edit its URL; as user, `/apps/new` shows not authorized.

**Acceptance Scenarios**:

1. **Given** an admin on `/apps/new`, **When** they pick a valid schema file, **Then** the form shows "Schema version:
   <x-schema-version>" before anything is saved.
2. **Given** a picked file that isn't valid JSON, **When** it is read, **Then** the form says the file isn't valid JSON
   (with the parser's reason) and saving is refused.
3. **Given** a picked file that is JSON but has no string `x-schema-version` (or isn't a JSON object), **When** it is
   read, **Then** the form says so and saving is refused.
4. **Given** an empty name, a name over 100 characters, or a URL that isn't an absolute http(s) address, **When** the
   admin saves, **Then** the form names the problem next to the field and nothing is sent.
5. **Given** no schema file on create, **When** the admin saves, **Then** the form says a schema is required and
   nothing is sent.
6. **Given** a valid name, URL and schema, **When** the admin saves, **Then** the app is created (name trimmed) and its
   details page opens.
7. **Given** a name another app already has, **When** the admin saves, **Then** the server's conflict message shows
   in the form; any other server refusal (for example a schema that doesn't compile) shows the same way.
8. **Given** an existing app on `/apps/:id/edit`, **When** it opens, **Then** the form is filled with its name and URL
   and shows its current schema version; saving without a new file keeps the schema.
9. **Given** the edit form, **When** the admin picks a new valid schema file and saves, **Then** the app's schema
   version becomes the file's version and the details page opens.
10. **Given** a non-admin, **When** `/apps/new` or `/apps/:id/edit` opens, **Then** the not-authorized screen shows,
    and the details page shows no Edit or Delete for the app.
11. **Given** an admin on an app's details page, **When** they delete the app and confirm, **Then** it is removed and
    the list opens; cancelling keeps it; while the app has contents the server's 409 message shows and it stays.
12. **Given** an address of an app that doesn't exist, **When** its details or edit page opens, **Then** a "not found"
    message with a link back to the apps shows.

---

### User Story 3 - Inspect an app and its schema (Priority: P1)

Anyone signed in opens an app and sees its name, URL, schema version and last change, can read the saved schema and
download it as a file.

**Why this priority**: authors need the schema to write valid contents.

**Independent Test**: open Feed The Monster: its URL and schema version 1.0.0 show; the schema text shows
`"x-schema-version": "1.0.0"`; "Download schema" saves `feed-the-monster-schema-1.0.0.json`.

**Acceptance Scenarios**:

1. **Given** an app, **When** `/apps/:id` opens, **Then** it shows the app's name as the page's subject, its URL (as a
   link opening in a new tab), its schema version and when it was last updated.
2. **Given** the details page, **When** it shows, **Then** a read-only, scrollable, labelled region shows the saved
   schema as indented JSON.
3. **Given** the details page, **When** the person chooses "Download schema", **Then** the browser saves the schema as
   `<app-name-slug>-schema-<version>.json` (JSON, indented).

---

### User Story 4 - Manage an app's contents (Priority: P1)

On an app's page the contents are listed with their language and schema version, can be filtered by language, and are
flagged when they were validated against an older schema. Editors add a content (name, language, JSON document typed,
pasted or loaded from a file), edit it, and delete it. When the server rejects the document, each problem is listed
with where it is in the document.

**Why this priority**: contents are what the app plays.

**Independent Test**: open Feed The Monster: "English – starter levels" is listed for English; filter by Swahili: none;
create a content with `{}` as its document: the server's problems are listed as `path: message`; delete the starter
content after confirming.

**Acceptance Scenarios**:

1. **Given** an app, **When** its details page opens, **Then** a table lists its contents with the columns Name,
   Language, Schema version, Updated and Actions.
2. **Given** the contents table, **When** the person picks a language in the "Language" filter, **Then** only that
   language's contents are listed and the address gets `?lang=<code>`; "All languages" removes it.
3. **Given** an address with `?lang=<code>`, **When** the page opens, **Then** the filter shows that language and the
   table lists only its contents.
4. **Given** a content whose schema version differs from the app's, **When** it is listed, **Then** its row shows an
   "Outdated" badge that says which schema versions differ; contents on the app's version show no badge.
5. **Given** no contents (for the filter), **When** the table would show, **Then** the page says there are none.
6. **Given** an editor, **When** the details page shows, **Then** "New content" (to `/apps/:id/contents/new`, carrying
   the filter's language) and each row's Edit and Delete show; contributors see View instead of Edit and no New or
   Delete.
7. **Given** the content form, **When** it opens, **Then** it has Name, Language (the CMS's languages) and a JSON
   document field with "Load from file"; an edited content's fields are filled from the saved content, the document
   as indented JSON.
8. **Given** the content form, **When** the editor chooses "Load from file" and picks a file, **Then** the document
   field holds the file's text.
9. **Given** an empty name (or over 100 characters), no language, or document text that isn't valid JSON, **When** the
   editor saves, **Then** the form names each problem (for JSON, the parser's message) and nothing is sent.
10. **Given** a valid form, **When** the editor saves a new content, **Then** it is created and the app's page opens;
    when they save an existing one, it is updated and confirmed.
11. **Given** a document the server rejects as not matching the schema (422), **When** the editor saves, **Then** the
    form shows the server's message and a list of its problems, one per line as `path: message`; other server
    refusals (for example a duplicate name, 409) show their message.
12. **Given** an editor, **When** they delete a content and confirm, **Then** it is removed from the table; cancelling
    keeps it.
13. **Given** a contributor, **When** they open a content, **Then** they see its name, language and document read-only
    (no Save, Load from file or Delete), and `/apps/:id/contents/new` shows the not-authorized screen.
14. **Given** an address of a content that doesn't exist, **When** it opens, **Then** a "not found" message with a link
    back to the app shows.

---

### User Story 5 - Launch an app with a content (Priority: P2)

From a content's row, anyone signed in launches the app in a new browser tab, playing that content.

**Why this priority**: it lets authors try a content in the real app; it depends on stories 1–4.

**Independent Test**: on Feed The Monster's page, choose Launch for "English – starter levels": a new tab opens at
`http://localhost:8080/?content=<encoded public content URL>`.

**Acceptance Scenarios**:

1. **Given** a content row, **When** the person chooses "Launch", **Then** a new tab opens (without a reference back to
   the CMS) at the app's URL with the `content` query parameter set to the URL-encoded absolute public address of that
   content.
2. **Given** an app URL that already has a query, **When** the launch address is built, **Then** `content` is appended
   with `&` and the existing parameters are kept.
3. **Given** an API configured with a relative base (same origin, as with the development proxy), **When** the launch
   address is built, **Then** the content's public address is still absolute (resolved against the CMS's own origin).

---

### Edge Cases

- A schema file is picked, then a second, invalid one: the error replaces the earlier version, and saving is refused.
- The JSON document is large (up to about 2 MB): typing, pasting and loading stay responsive (no per-keystroke
  re-layout or syntax highlighting).
- The server's 422 problems have the root's path (`/` or empty, the whole document): the line shows
  `(document): message`.
- A `?lang=` code the CMS doesn't know: the filter still shows it (by its code), and the table lists what the server
  returns for it (normally none).
- A content of a language that was since deleted: the table shows its language code.
- The app's URL cannot be launched by the browser (popup blocked): the browser's own behavior applies; the CMS can't
  detect it because the tab has no reference back.
- A save or delete is already in flight: the buttons say so and a second press does nothing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The side navigation MUST offer "Apps" (`/apps`) to every signed-in role.
- **FR-002**: `/apps` MUST list the apps sorted by name with name (linked to its page), URL, schema version, number of
  contents and last update; admins MUST get "New app".
- **FR-003**: Admins MUST be able to create an app (name 1–100 characters after trimming, absolute http/https URL,
  schema file) and edit it (any of name, URL, schema). Non-admins MUST get the not-authorized screen on those pages.
- **FR-004**: The app form MUST read a picked schema file in the browser and show its `x-schema-version` before saving,
  or explain why the file can't be used (not JSON, not a JSON object, no string `x-schema-version`), refusing to save.
- **FR-005**: Admins MUST be able to delete an app after confirming; a server refusal (409 while it has contents) MUST
  show.
- **FR-006**: `/apps/:id` MUST show the app's name, URL, schema version and last update, a read-only schema viewer, and
  a "Download schema" action that saves the schema as JSON.
- **FR-007**: `/apps/:id` MUST list the app's contents (name, language, schema version, last update, actions) with a
  language filter synced to `?lang=`, and an "Outdated" badge when a content's schema version differs from the app's.
- **FR-008**: Editors MUST be able to create, edit and delete (with confirmation) contents: name (1–100 characters),
  language (from the CMS's languages), JSON document typed, pasted or loaded from a file. Contributors MUST see contents
  read-only.
- **FR-009**: The content form MUST refuse document text that isn't valid JSON, with the parser's message, before
  sending; it MUST show a server 422's problems as a `path: message` list and any other refusal's message.
- **FR-010**: Every content row MUST offer "Launch", which opens the launch address in a new tab with
  `noopener,noreferrer`. The launch address MUST be built by one tested function: app URL + (`&` if the URL contains
  `?`, else `?`) + `content=` + the URL-encoded absolute public content address (API base + `/api/public/contents/<id>`,
  resolved against the CMS's origin when the base is relative).
- **FR-011**: Both API implementations MUST provide the contract's app and content endpoints: the mock with the
  contract's rules (400, 403, 404, 409, a 400 for a document that isn't a JSON object, and a realistic 422 for at
  least a document that lacks the schema's required top-level fields, has extra ones, or has top-level values of the
  wrong type) and the contract's seed (Feed The Monster, its schema, and "English – starter
  levels" with three levels), stored as fixture files in this project.
- **FR-012**: The new pages MUST load on demand with a loading state inside the existing error boundary, and add
  nothing to the start-up bundle.
- **FR-013**: Every new page and dialog MUST pass the automated accessibility check.

### Key Entities

- **App**: a game the CMS manages. Name (unique), URL where it runs, saved content schema (JSON Schema) and the schema
  version the schema declares, number of contents, created and updated times.
- **Content**: a JSON document for one app in one language. Name (unique per app and language), language, the schema
  version it was last validated against, the document itself, created and updated times.
- **Validation problem**: one reason the server rejected a document: where in the document (`path`) and what is wrong
  (`message`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In mock mode an editor can find Feed The Monster's English content and launch it in under 30 seconds from
  signing in.
- **SC-002**: Every acceptance scenario above has at least one automated test, and the automated accessibility check
  passes on every new page for every role whose screen differs.
- **SC-003**: Every request the HTTP client sends for apps and contents matches the contract's method, path and body,
  checked by tests against a recording fetch.
- **SC-004**: Loading a 2 MB document into the editor and saving it completes without the page becoming unresponsive
  (no per-keystroke work proportional to the document size beyond the browser's own text field).
- **SC-005**: The start-up bundle stays within the 150 kB budget; the new section adds nothing to it.

## Assumptions

- The API follows the project's existing conventions: route prefix `/api` (so `/apps` is `/api/apps` and the public
  document is `/api/public/contents/:id`), the error envelope `{ error: { code, message, details? } }`, and the 422
  problems as an array of `{ path, message }` in `error.errors` or `error.details` (both are read; `path` a JSON
  pointer string or an array of keys). Listed for the backend in the plan's cross-project needs.
- The public content address is built from the configured API base URL (`VITE_API_BASE_URL`, empty = same origin).
  In mock mode no server holds the mock's contents, so the launched app can't fetch the document unless a real API
  with the same content id answers at that address; the app then shows its own error screen. This is documented, not
  hidden.
- The languages offered come from the existing languages API.
- Large documents are edited as plain text; there is no syntax highlighting or schema-aware editing in this feature.

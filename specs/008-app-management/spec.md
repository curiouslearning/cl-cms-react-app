# Feature Specification: App Management

**Feature Branch**: `008-app-management`

**Created**: 2026-10-13

**Status**: Draft (amended for contract v2)

**Input**: Orchestrator: "App management in the CMS frontend: a list of apps, app details with a saved content schema,
per-app contents filterable by language, JSON content editing with server validation errors, and launching an app in a
new tab with a selected content. Build against the cross-project contract (section 3 is the UI; section 2 and the seed
define the API) through the mock data layer, with the same seed."

**Amended for contract v2** (orchestrator, 2026-10-13): "Adding an app loads and saves its schema. App content is built
per selected language with a nested form generated from the schema." App create/edit sends name and URL and the API
loads the schema from the app; schema file upload stays as a fallback; the app page shows where the schema comes from
and offers Reload schema. The content editor gains a Form tab generated from the schema (react-jsonschema-form) next
to the JSON tab, starts new contents from the schema's defaults, validates in the browser before sending, maps the
server's problems onto fields, and stays usable with a full FTM language document (~1–2 MB).

The authoritative cross-project contract is copied verbatim to
[contracts/app-management-contract.md](./contracts/app-management-contract.md) (source:
`docs/app-management/contract.md`, draft v2, 2026-10-13; v2 adds §4 and changes §2's `POST /apps` and §3).

## Clarifications

### Session 2026-10-13 (settled from the orchestrator's brief and the contract; no human questions were needed)

- Q: Who may do what? → A: Any signed-in role reads apps, schemas and contents and may launch a content. Only admins
  create, edit and delete apps. Editors (admin and user) create, edit and delete contents. Contributors see contents
  read-only. `/apps/new` and `/apps/:id/edit` show the existing not-authorized screen to non-admins;
  `/apps/:id/contents/new` shows it to contributors.
- Q: How is the schema provided? → A: *(Superseded by contract v2, see the next session: the schema is loaded from
  the app by default; the file below is the fallback.)* As a `.json` file picked from disk. The page reads it in the browser and, before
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
- Q: What is sent when a content is saved? → A: *(Amended by contract v2: the document is also checked against the
  schema in the browser first, see the next session.)* Its name, language and the parsed JSON document. Text that isn't valid
  JSON is refused in the browser with the parser's message and nothing is sent. A server refusal of the document (422)
  is listed as `path: message` lines.
- Q: What does Launch open? → A: The app's URL in a new tab, with a `content` query parameter holding the absolute,
  URL-encoded address of the content's public document (`<API base>/api/public/contents/<id>`). The new tab gets no
  reference back to the CMS (`noopener,noreferrer`).
- Q: May an admin delete an app? → A: Yes, the contract offers it (admin, refused with 409 while the app still has
  contents); the app details page offers Delete to admins, with a confirmation, and shows the server's 409 message.

### Session 2026-10-13 (contract v2; settled from the orchestrator's brief and contract §3–§4)

- Q: How does an app get its schema now? → A: By default the API loads it from the app: on create the form sends only
  name and URL (no `schema`) and the API fetches `<app URL>/content-schema.json` (contract §4's derivation; the form
  shows that address before saving). Uploading a schema file stays as a fallback ("Upload a schema file"). After the
  save the app page shows the resulting schema version.
- Q: And on edit? → A: The PATCH endpoint does not load schemas, so "load from the app" on edit means: save the name
  and URL (PATCH), then reload the schema (`POST /apps/:id/schema/reload`). The edit form offers three schema choices:
  "Load from the app" (the default, as the contract says), "Upload a schema file" and "Keep the current schema"
  (only the PATCH), so an app can be renamed while its host is down. If the reload fails after the PATCH succeeded, the
  form stays open, says the name and URL were saved but the schema was not loaded (with the server's message) and that
  the app keeps its current schema version.
- Q: What does the app page show about its schema? → A: The schema address (`schemaUrl`), and either "Loaded from the
  app <time>" (`schemaFetchedAt`) or "Uploaded as a file" (`schemaFetchedAt` null). Admins get "Reload schema", which
  loads it again; on success the page shows the new schema version (contents' "Outdated" badges follow), on failure
  the server's message (422 `SCHEMA_FETCH_FAILED`, or 400 when the schema doesn't compile).
- Q: How is a content document edited? → A: Two tabs over the **same** document. **Form** (default): a nested form
  generated from the app's schema, labels and help from the schema's `title`/`description` (the property name when
  there is no title); arrays can be added to, removed from, reordered and collapsed. **JSON**: the plain-text editor
  with "Load from file" of the first session. Switching tabs carries the document over; text that isn't valid JSON
  blocks switching to Form with the parser's message.
- Q: What does a new content start from? → A: The schema's defaults (what the form generator derives from the schema:
  `default` values, empty objects, and arrays filled to their `minItems`), not `{}`.
- Q: When is the document checked against the schema? → A: On save, in the browser, against the app's saved schema
  (JSON Schema draft 2020-12, the `x-schema-version` keyword known). While it has problems nothing is sent: the
  problems are listed as `path: message` and shown on the matching fields. The server's 422 problems are shown the same
  way. A problem whose path doesn't lead to a field in the form is only listed. If the schema can't be compiled in the
  browser, the document is sent unchecked and the server decides (the page says so).
- Q: Which language is the content's? → A: The Language select (the CMS's languages) sets the content's `langCode`; it
  does not change the document.
- Q: How does the form stay usable with a full FTM document (~1–2 MB, ~150 levels)? → A: Every array of objects starts
  collapsed and its items' fields are only created when an item is opened. The document's top-level arrays of objects
  (FTM: `Levels`) are edited as lists of collapsible items, each opened item being its own small form, so typing in one
  level never re-processes the whole document. Problems in a closed item are counted on its header.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the apps the CMS manages (Priority: P1)

Anyone signed in opens "Apps" in the side navigation and sees every app (for example Feed The Monster) with its URL,
schema version, number of contents and when it last changed.

**Why this priority**: every other app task starts from this list.

**Independent Test**: in mock mode, sign in as any role, choose "Apps": Feed The Monster is listed with schema version
2.0.0 and 1 content.

**Acceptance Scenarios**:

1. **Given** any signed-in role, **When** the side navigation shows, **Then** it offers "Apps" (`/apps`).
2. **Given** the seed, **When** `/apps` opens, **Then** a table lists the apps sorted by name with the columns Name,
   URL, Schema version, Contents and Updated; each name links to `/apps/:id`.
3. **Given** an admin, **When** `/apps` opens, **Then** a "New app" link to `/apps/new` shows; other roles don't see it.
4. **Given** no apps exist, **When** `/apps` opens, **Then** the page says there are no apps yet.
5. **Given** the apps can't be loaded, **When** `/apps` opens, **Then** the error shows with a way to try again.

---

### User Story 2 - Register and edit an app (Priority: P1)

An admin registers an app by giving it a name and its URL; on save the CMS loads the app's content schema (a JSON
Schema) from the app and shows which schema version it declares. If the app can't serve it, the admin uploads the
schema file instead and sees its version before saving. Later they can rename the app, change its URL, load its schema
again or upload a new one, and delete an app that has no contents.

**Why this priority**: without an app and its schema there is nothing to store contents for.

**Independent Test**: as admin, create "Demo" at `https://demo.example.org/` (the mock serves the FTM schema): its page
shows schema version 2.0.0 loaded from `https://demo.example.org/content-schema.json`; create "Gone" at
`https://gone.invalid/`: the form shows the server's "couldn't load the schema" message; create it again with a schema
file declaring `x-schema-version` 2.0.0; as user, `/apps/new` shows not authorized.

**Acceptance Scenarios**:

1. **Given** an admin on `/apps/new`, **When** the form opens, **Then** the schema choice is "Load from the app" and,
   once the URL is a valid address, the form says the schema will be loaded from `<URL>/content-schema.json` (contract
   §4's derivation); **When** they choose "Upload a schema file" and pick a valid file, **Then** the form shows "Schema
   version: <x-schema-version>" before anything is saved.
2. **Given** a picked file that isn't valid JSON, **When** it is read, **Then** the form says the file isn't valid JSON
   (with the parser's reason) and saving is refused.
3. **Given** a picked file that is JSON but has no string `x-schema-version` (or isn't a JSON object), **When** it is
   read, **Then** the form says so and saving is refused.
4. **Given** an empty name, a name over 100 characters, or a URL that isn't an absolute http(s) address, **When** the
   admin saves, **Then** the form names the problem next to the field and nothing is sent.
5. **Given** "Upload a schema file" without a file picked, **When** the admin saves, **Then** the form says a schema
   file is required and nothing is sent.
6. **Given** a valid name and URL with "Load from the app", **When** the admin saves, **Then** the app is created with
   name and URL only (no schema sent; the server loads it), its details page opens and a confirmation names the loaded
   schema version; with "Upload a schema file" the file's schema is sent and the app is created the same way.
7. **Given** a name another app already has, **When** the admin saves, **Then** the server's conflict message shows
   in the form; any other server refusal (a schema that couldn't be loaded, 422 `SCHEMA_FETCH_FAILED`, or one that
   doesn't compile, 400) shows its message the same way and nothing is created.
8. **Given** an existing app on `/apps/:id/edit`, **When** it opens, **Then** the form is filled with its name and URL,
   shows its current schema version, and offers "Load from the app" (selected), "Upload a schema file" and "Keep the
   current schema".
9. **Given** the edit form, **When** the admin saves with "Load from the app", **Then** the changed name/URL are saved
   and the schema is reloaded from the (new) URL, and the details page opens with the resulting version; with "Upload a
   schema file" the file's schema is saved; with "Keep the current schema" only the changed name/URL are saved.
10. **Given** a non-admin, **When** `/apps/new` or `/apps/:id/edit` opens, **Then** the not-authorized screen shows,
    and the details page shows no Edit or Delete for the app.
11. **Given** an admin on an app's details page, **When** they delete the app and confirm, **Then** it is removed and
    the list opens; cancelling keeps it; while the app has contents the server's 409 message shows and it stays.
12. **Given** an address of an app that doesn't exist, **When** its details or edit page opens, **Then** a "not found"
    message with a link back to the apps shows.
13. **Given** the edit form with "Load from the app", **When** the name/URL save succeeds but the schema can't be
    loaded, **Then** the form stays open and says the name and URL were saved but the schema wasn't loaded (with the
    server's message), and that the app keeps its current schema version.

---

### User Story 3 - Inspect an app and its schema (Priority: P1)

Anyone signed in opens an app and sees its name, URL, schema version and last change, where its schema comes from and
when it was loaded, can read the saved schema and download it as a file. Admins can load the schema again from the app.

**Why this priority**: authors need the schema to write valid contents.

**Independent Test**: open Feed The Monster: its URL and schema version 2.0.0 show; the schema text shows
`"x-schema-version": "2.0.0"`; "Download schema" saves `feed-the-monster-schema-2.0.0.json`.

**Acceptance Scenarios**:

1. **Given** an app, **When** `/apps/:id` opens, **Then** it shows the app's name as the page's subject, its URL (as a
   link opening in a new tab), its schema version and when it was last updated.
2. **Given** the details page, **When** it shows, **Then** a read-only, scrollable, labelled region shows the saved
   schema as indented JSON.
3. **Given** the details page, **When** the person chooses "Download schema", **Then** the browser saves the schema as
   `<app-name-slug>-schema-<version>.json` (JSON, indented).
4. **Given** an app, **When** its details page shows, **Then** it shows the schema address (`schemaUrl`) and either
   "Loaded from the app" with the time of the last load (`schemaFetchedAt`) or "Uploaded as a file" when it was
   uploaded.
5. **Given** an admin on the details page, **When** they choose "Reload schema", **Then** the schema is loaded again
   from the app and the page shows the resulting schema version, load time and schema (and the contents' "Outdated"
   badges against it), with a confirmation; while it runs the button says so.
6. **Given** a reload the server refuses (422 `SCHEMA_FETCH_FAILED` or 400), **When** it fails, **Then** the page shows
   the server's message and keeps the app as it was; non-admins see no "Reload schema".

---

### User Story 4 - Manage an app's contents (Priority: P1)

On an app's page the contents are listed with their language and schema version, can be filtered by language, and are
flagged when they were validated against an older schema. Editors add a content (name, language, and its document,
built with a form generated from the app's schema or typed, pasted or loaded from a file as JSON), edit it, and delete
it. Problems with the document, found in the browser before sending or by the server, are listed with where they are
in the document and shown on the matching fields.

**Why this priority**: contents are what the app plays.

**Independent Test**: open Feed The Monster: "English – starter levels" is listed for English; filter by Swahili: none;
open the starter content: the Form tab shows its title and three closed levels; open level 1 and change a prompt
text; create a content and save the schema's defaults unchanged: the browser lists the problems (nothing sent); delete
the starter content after confirming.

**Acceptance Scenarios**:

1. **Given** an app, **When** its details page opens, **Then** a table lists its contents with the columns Name,
   Language, Schema version, Updated and Actions.
2. **Given** the contents table, **When** the person picks a language in the "Filter by language" select (named apart from the header's "Language" picker), **Then** only that
   language's contents are listed and the address gets `?lang=<code>`; "All languages" removes it.
3. **Given** an address with `?lang=<code>`, **When** the page opens, **Then** the filter shows that language and the
   table lists only its contents.
4. **Given** a content whose schema version differs from the app's, **When** it is listed, **Then** its row shows an
   "Outdated" badge that says which schema versions differ; contents on the app's version show no badge.
5. **Given** no contents (for the filter), **When** the table would show, **Then** the page says there are none.
6. **Given** an editor, **When** the details page shows, **Then** "New content" (to `/apps/:id/contents/new`, carrying
   the filter's language) and each row's Edit and Delete show; contributors see View instead of Edit and no New or
   Delete.
7. **Given** the content form, **When** it opens, **Then** it has Name, "Content language" (the CMS's languages) and the
   document editor with the tabs "Form" (selected) and "JSON"; the JSON tab has the document as indented JSON in a
   text field with "Load from file"; an edited content's fields are filled from the saved content.
8. **Given** the JSON tab, **When** the editor chooses "Load from file" and picks a file, **Then** the document
   field holds the file's text.
9. **Given** an empty name (or over 100 characters), no language, or (on the JSON tab) document text that isn't valid
   JSON, **When** the editor saves, **Then** the form names each problem (for JSON, the parser's message) and nothing
   is sent.
10. **Given** a valid form whose document matches the schema, **When** the editor saves a new content, **Then** it is
    created and the app's page opens; when they save an existing one, it is updated and confirmed.
11. **Given** a document the server rejects as not matching the schema (422), **When** the editor saves, **Then** the
    form shows the server's message and a list of its problems, one per line as `path: message`, and each problem whose
    path leads to a field in the form shows on that field; other server refusals (for example a duplicate name, 409)
    show their message.
12. **Given** an editor, **When** they delete a content and confirm, **Then** it is removed from the table; cancelling
    keeps it.
13. **Given** a contributor, **When** they open a content, **Then** they see its name, language and document read-only
    (no Save, Load from file or Delete), and `/apps/:id/contents/new` shows the not-authorized screen.
14. **Given** an address of a content that doesn't exist, **When** it opens, **Then** a "not found" message with a link
    back to the app shows.
15. **Given** the Form tab, **When** it shows, **Then** it is generated from the app's schema: one field per property,
    labelled by the property's schema `title` (else its name) with its `description` as help, the right control per
    type (text, number, checkbox, select for `enum`), nested objects as groups and arrays as lists.
16. **Given** an array in the Form tab, **When** the editor works with it, **Then** they can add an item (filled from
    the schema's defaults), remove an item, move an item up or down, and open or close (collapse) each item; items of
    arrays of objects start closed.
17. **Given** the Form tab, **When** the editor changes a field and switches to the JSON tab, **Then** the JSON text is
    the changed document; **When** they change the JSON text and switch back, **Then** the form shows the change;
    **Given** JSON text that isn't valid, **When** they try to switch to Form, **Then** they stay on JSON and see the
    parser's message.
18. **Given** `/apps/:id/contents/new`, **When** it opens, **Then** the document starts from the schema's defaults and
    the Language is the filter's language when one was carried over.
19. **Given** a document that doesn't match the schema, **When** the editor saves (from either tab), **Then** nothing
    is sent, the form says the document has problems and lists them as `path: message`, and each problem whose path
    leads to a field shows on that field; a closed item that holds problems says how many on its header.
20. **Given** a full FTM language document (about 150 levels, ~0.7 MB; up to 2 MB), **When** the content opens and the
    editor types in a field of an opened level, **Then** the page stays responsive: only the opened items' fields
    exist, and a change re-processes only the item being edited.
21. **Given** a contributor, **When** they open a content, **Then** the Form tab shows the document read-only (no add,
    remove or move; fields not editable) and the JSON tab's text is read-only.

---

### User Story 5 - Launch an app with a content (Priority: P2)

From a content's row, anyone signed in launches the app in a new browser tab, playing that content.

**Why this priority**: it lets authors try a content in the real app; it depends on stories 1–4.

**Independent Test**: on Feed The Monster's page, choose Launch for "English – starter levels": a new tab opens at
`http://localhost:8080/?content=<the content's publicUrl, URL-encoded>`.

**Acceptance Scenarios**:

1. **Given** a content row, **When** the person chooses "Launch", **Then** a new tab opens (without a reference back to
   the CMS) at the app's URL with the `content` query parameter set to the content's `publicUrl` as the API gave it
   (amended contract: the frontend never builds the public address itself).
2. **Given** an app URL that already has a query, **When** the launch address is built, **Then** the existing
   parameters are kept (an existing `content` is replaced).
3. **Given** an app URL with a hash (`#…`), **When** the launch address is built, **Then** `content` goes into the query
   and the hash stays at the end.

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
- The document is replaced (JSON tab, Load from file) after problems were shown: the problems shown on fields are
  cleared, since they were about the old document; the list stays until the next save.
- An address with an id the API refuses as malformed (400 on `id` or `contentId`): shown as "not found".
- The app URL points at a file (`…/index.html`): the schema address drops the file name (amended contract §4).
- An app's URL changes on edit with "Load from the app": the schema is loaded from the **new** URL's address.
- A schema reload that returns the same version: the page still updates the load time; nothing else changes.
- The app's schema can't be compiled in the browser (an unsupported keyword): the Form tab is replaced by a message
  saying so, the JSON tab still works, and the document is sent unchecked so the server decides.
- A server problem whose path doesn't exist in the current document (for example an item that was since removed): it
  is only listed.
- A server problem in a level that is closed: the level's header shows its problem count; opening it shows the
  problem on the field.
- A document whose root isn't a JSON object, or a schema whose root isn't an object schema: the Form tab shows the
  whole document as one generated form without the per-item lists.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The side navigation MUST offer "Apps" (`/apps`) to every signed-in role.
- **FR-002**: `/apps` MUST list the apps sorted by name with name (linked to its page), URL, schema version, number of
  contents and last update; admins MUST get "New app".
- **FR-003**: Admins MUST be able to create an app (name 1–100 characters after trimming, absolute http/https URL;
  no username or password in it (amended contract §4); the schema loaded from the app by default, or a schema file) and
  edit it (any of name and URL; the schema loaded from
  the app, uploaded, or kept). Non-admins MUST get the not-authorized screen on those pages.
- **FR-004**: When the admin chooses to upload a schema file, the app form MUST read it in the browser and show its
  `x-schema-version` before saving, or explain why the file can't be used (not JSON, not a JSON object, no string
  `x-schema-version`), refusing to save.
- **FR-005**: Admins MUST be able to delete an app after confirming; a server refusal (409 while it has contents) MUST
  show.
- **FR-006**: `/apps/:id` MUST show the app's name, URL, schema version and last update, a read-only schema viewer, and
  a "Download schema" action that saves the schema as JSON.
- **FR-007**: `/apps/:id` MUST list the app's contents (name, language, schema version, last update, actions) with a
  language filter synced to `?lang=`, and an "Outdated" badge when a content's schema version differs from the app's.
- **FR-008**: Editors MUST be able to create, edit and delete (with confirmation) contents: name (1–100 characters),
  language (from the CMS's languages, setting the content's `langCode`), and the document, edited in the Form tab or as
  JSON typed, pasted or loaded from a file. Contributors MUST see contents read-only.
- **FR-009**: The content form MUST refuse document text that isn't valid JSON, with the parser's message, before
  sending; it MUST show a server 422's problems as a `path: message` list (and on fields, FR-018) and any other
  refusal's message.
- **FR-010**: Every content row MUST offer "Launch", which opens the launch address in a new tab with
  `noopener,noreferrer`. The launch address MUST be built by one tested function per the amended contract: parse the
  app URL with `URL` and `searchParams.set('content', publicUrl)`, keeping the other parameters and the hash. The
  public address is the content's `publicUrl` from the API (the mock produces one too).
- **FR-011**: Both API implementations MUST provide the contract's app and content endpoints: the mock with the
  contract's rules (400, 403, 404, 409, a 400 for a document that isn't a JSON object, and a realistic 422 for at
  least a document that lacks the schema's required top-level fields, has extra ones, or has top-level values of the
  wrong type) and the contract's seed (Feed The Monster, its schema, and "English – starter
  levels" with three levels), stored as fixture files in this project.
- **FR-012**: The new pages MUST load on demand with a loading state inside the existing error boundary, and add
  nothing to the start-up bundle.
- **FR-013**: Every new page and dialog MUST pass the automated accessibility check.
- **FR-014**: Creating an app with "Load from the app" MUST send name and URL only, so the API loads the schema from
  the app; the form MUST show the address it will be loaded from (contract §4) and, after saving, the resulting schema
  version. Editing with "Load from the app" MUST save the changes and then reload the schema
  (`POST /apps/:id/schema/reload`), reporting a reload failure without losing the saved changes.
- **FR-015**: The app details page MUST show `schemaUrl` and `schemaFetchedAt` ("Uploaded as a file" when null), and
  offer admins "Reload schema", showing the result or the server's message (422 `SCHEMA_FETCH_FAILED`, 400).
- **FR-016**: The content document editor MUST offer a Form tab generated from the app's schema (react-jsonschema-form,
  MUI theme, Ajv draft 2020-12 with the `x-schema-version` keyword) and a JSON tab editing the same document, with
  add/remove/reorder/collapse on arrays, labels and help from `title`/`description`, and a new content starting from
  the schema's defaults.
- **FR-017**: Saving a content MUST validate the document against the app's schema in the browser first and send
  nothing while it has problems (unless the schema can't be compiled in the browser, which the page says).
- **FR-018**: Problems found in the browser or listed by the server's 422 (JSON Pointer paths) MUST be shown on the
  form field their path leads to (including inside a closed item, whose header counts them), and all of them as a
  `path: message` list.
- **FR-019**: The content editor MUST stay responsive with a full FTM language document (~1–2 MB): items of arrays of
  objects start closed and their fields are created only when opened; editing an item of a top-level array of objects
  re-processes only that item.

### Key Entities

- **App**: a game the CMS manages. Name (unique), URL where it runs, saved content schema (JSON Schema) and the schema
  version the schema declares, the address the schema is loaded from and when it was last loaded (none when uploaded),
  number of contents, created and updated times.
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
- **SC-004**: Opening a 2 MB document and saving it completes without the page becoming unresponsive, and typing in
  either tab does no per-keystroke work proportional to the document size (JSON tab: nothing beyond the browser's own
  text field; Form tab: only the edited item of a top-level array is re-processed).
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
- The JSON tab has no syntax highlighting; schema-aware editing is the Form tab's job (contract v2).
- The schema is fetched by the API, not the browser (contract §4), so the app host needs no CORS; the mock stands in
  with the seeded FTM schema for every app URL except hosts under `.invalid`, which fail.

# Research: Language page with an Apps tab

## R1 Drag and drop without a library

- **Decision**: the browser's own drag events (`draggable`, `dragstart`, `dragover`, `drop`, `dragend`) on each row, plus
  Move up / Move down buttons as the accessible path.
- **Rationale**: no drag-and-drop library is in the app (`package.json`: none), the ticket allows one only after the
  dependency rule (AGENTS.md §2), and the rule's first check fails: the platform covers a single short vertical list.
  Keyboard and screen reader users reorder with the buttons, which the ticket names as the accessible path; that is
  what a library like dnd-kit would mainly add.
- **Alternatives considered**: `@dnd-kit/core` + `@dnd-kit/sortable` (about 15 kB gzip, MIT, keyboard sensor): not
  needed with the buttons; `@hello-pangea/dnd` (heavier, about 30 kB): same. Touch drag is not supported by the native
  events; touch users use the buttons (stated in the test plan).

## R2 Optimistic changes and rollback

- **Decision**: keep the API's last answer and the shown list apart; a change transforms the shown list at once, and a
  failure puts the API's last answer back. Changes are serialised.
- **Rationale**: every write answers the whole list (the contract), so success needs no merging; serialising keeps a
  later answer from being overwritten by an earlier one, and the rollback target is always the last confirmed list.

## R3 Where the page lives in the routes

- **Decision**: a sibling route `languages/:code` next to the existing `languages` route (whose children `new` and
  `:code/edit` render in the list page's outlet).
- **Rationale**: nesting it under `languages` would render the list page around it. React Router ranks the static
  `languages/new` above `languages/:code`, and `languages/:code/edit` still matches the nested child.

## R4 Language status for the notice

- **Decision**: read the language from `languages.list()`, already used by the app, instead of adding a single-language
  read.
- **Rationale**: no new API surface; the list is small. An unknown code shows "Language not found".

## R5 Icon

- **Decision**: the chosen language pack's icon via the existing `content.iconUrl(itemId)`, shown only when the list's
  `icon` is not null; a placeholder otherwise or when the image fails.

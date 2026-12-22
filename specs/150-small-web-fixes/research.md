# Research: the small faults from the test of `develop`

Read at web `develop` `066b9d3`. The overflow was measured in a browser on the local stack running web `0d7c1d5`
(the code of these parts is the same) at a 1,024 px window, signed in as an admin with sample data; styles were
changed in the page only to test the fix.

## R1. Why pages scroll sideways

- `VisuallyHidden` (`src/shared/ui/layout.tsx`) set `sx` `width: 1, height: 1`. In MUI `sx` a number from 0 to 1 is a
  fraction, so the clipped text was as wide as its containing block: with no positioned ancestor, the page.
- Three more copies of that style: `AssetDetail.tsx` (Library's detail-panel status), `dialog.tsx` (`HIDDEN`, a
  dialog's hidden description) and `confirm-dialog.tsx` (the confirmation's hidden description).
- Measured `scrollWidth` against `clientWidth` (1,009 with a vertical scroll bar, 1,024 without):

| Page | Before | Hidden text 1 px | And the table's box positioned |
|---|---|---|---|
| Languages | 2,034 | 1,027 | 1,009 |
| Users | 2,019 | 1,011 | 1,009 |
| MCP & developer tools | 1,885 | 1,009 | 1,009 |
| UI text | 1,866 | 1,024 | 1,024 |
| Library | 1,322 | 1,009 | 1,009 |
| `/languages/en` (Apps tab) | 1,300 | 1,024 | 1,024 |

- Library: the only element past the edge was the detail panel's `role="status"`, 1,009 px wide from x 313.
- The rest at 1 px: the "Actions" header's hidden text sits past the visible part of a table that scrolls sideways in
  its card. Its scroll box (MUI `TableContainer`, `overflow-x: auto`) is not positioned, so the absolutely placed text
  takes the page as its containing block and is not clipped by the box. A positioned box keeps it in.
- Home, Game library, Content versions, Upload content, Publish and Activity library did not scroll sideways.
- The issue's "after a dialog the page can sit shifted left with the sidebar hidden" is the same overflow: closing a
  dialog gives focus back to the control that opened it, and the browser scrolls a control past the window's edge
  (a row's action in the "Actions" column) into view, sideways. With no overflow there is nothing to scroll.

## R2. "N lang"

- `buildTree.ts` gave an engine without a core level `${langs.length} lang`, one entry per language-pack version;
  `InventoryTree.tsx` gave a core `core · ${core.langs.length} lang`, the same. On the sample data Feed The Monster has
  English v1 and v2, Haitian Creole, Hindi and Swahili: 5 versions, 4 languages.

## R3. The slug rule

- API `ContentSlug` (`docs/openapi.yaml`): `pattern '^[a-z0-9][a-z0-9-]*$'`, `maxLength 64`; the validation trims first
  (`engines.validation.ts`, `contentSlugSchema`, message "Must use lowercase letters, digits and hyphens"). The mock has
  the same pattern (`SLUG_PATTERN`, `mock/runtime.ts`) but no length limit.
- `ReserveCards.tsx` checked only for an empty field before the confirmation "This identity is permanent. It can never
  be renamed, deleted, or reused."; the API's refusal came after it, as a toast.

## R4. The confirmation read twice

- `confirm-dialog.tsx` labels the alert dialog by its title and describes it by its description; with no description
  it renders the title again, hidden, as the description (since the MUI migration). A screen reader reads the
  dialog's name and then its description: the same sentence twice.
- Confirmations with no description: removing a library item's audio (`AssetAudio.tsx`), a UI text recording
  (`UiTextDialog.tsx`), a media file (`media-file.tsx`); deleting a UI text string or translation (`UiTextDialog.tsx`).

## R5. Focus after deleting a language

- `LanguagesPage.tsx` moves focus after a reload only when `changed` names a row; the status change sets it, `remove`
  did not. The confirmation returns focus to "Delete <code>", which leaves the page with its row, so focus fell to the
  page body.

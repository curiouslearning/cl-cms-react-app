# Implementation Plan: Small web fixes from the test of `develop`

**Branch**: `150-small-web-fixes` | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#150

## Summary

Seven small fixes, one task each: hidden text drawn 1 px from one shared style, with the table's scroll box
positioned; "Goes live" only on apps that are on; "N lang" counting languages; the slug's format checked before the
reservation's confirmation; the sidebar's two missing icons; focus after deleting a language and version buttons that
name their game; leftover wording.

## Technical Context

React 19, TypeScript strict, MUI, Jest with Testing Library and `jest-axe`. No new dependency (the two icons are in
`@mui/icons-material`, already approved), no new route, no API change.

## Constitution Check

- I. Strict types: new pure functions are typed; no cast, no `any`.
- II. Features: `src/shared/ui` (`visually-hidden.ts`, `layout.tsx`, `table.tsx`, `dialog.tsx`, `confirm-dialog.tsx`), `src/app/layout`
  (`SideNav.tsx`), `src/features/languages`, `src/features/inventory`, `src/features/upload`, `src/features/ui-text`,
  `src/features/library`. Features import the shared style from `@/shared/ui/visually-hidden`; no import across features'
  internals.
- III. Tests first: each task's `it(...)` cases fail before its code; expectations of the old behaviour ("5 lang", the
  old button names, the old wording) change in the same task. Each rule is tested once at its lowest layer (TESTSPEC
  2.2): the hidden style in `layout.spec.tsx`, the table's box in `table.spec.tsx`, the "Goes live" rule and the
  language count in their `model/` specs, the slug rule in `uploadRules.spec.ts` and its wiring in
  `ReserveCards.spec.tsx`, the icons in `SideNav.spec.tsx`, the focus in `LanguagesPage.spec.tsx`, the game's title in
  `buildTree.spec.ts` and the button names in `ItemLine.spec.tsx` and `PreviewThumb.spec.tsx` (new), the wording in
  each component's spec, the confirmation in `confirm.spec.tsx`.
- IV. Gates: fast mode per commit (`Gates (fast mode): …`); the full run once at the end, on the pushed head.
- V. UI: MUI icons per icon (`@mui/icons-material/TextFieldsOutlined`, `ExtensionOutlined`); styles through `sx`.
- VI. Accessibility: the fixes are accessibility fixes (hidden text, focus, names, a confirmation read once); the axe
  checks stay.
- VII. No new chunk: `confirm-dialog.tsx` stays lazy; `visually-hidden.ts` is a constant shared by the files that use it.
- VIII. Spec Kit straight through; the living documents in the last tasks, body and fragment, one commit each.
- IX. No dependency.

## Design

- `src/shared/ui/visually-hidden.ts` (new): `VISUALLY_HIDDEN`, an `sx` object (absolute, `'1px'` by `'1px'`, clipped,
  no wrap, `m: -0.125`), in a file of its own so `layout.tsx` exports components only. `VisuallyHidden`
  (`layout.tsx`), `AssetDetail.tsx` and `dialog.tsx` (`HIDDEN`) use it in place of their copies; `confirm-dialog.tsx`
  had one too, used for its hidden copy of the title, which T007 removes.
- `src/shared/ui/table.tsx`: `TableContainer` with `position: 'relative'`.
- `src/features/languages/model/appRows.ts`: `goesLiveText(app)`: `packText(app)` when the state is on and there are
  packs, else `null`; `LanguageAppRow.tsx` shows " · Goes live: …" from it.
- `src/features/inventory/model/buildTree.ts`: `languageCount(items)` (distinct `langCode`, the shown name when there
  is none); `countLabel` and a new `CoreNode.countLabel` ("<n> lang") use it; `InventoryTree.tsx` shows the core's.
- `src/features/upload/model/uploadRules.ts`: `slugProblem(kind, value)`: `null` or the message; `ReserveCards.tsx`
  checks it after the empty check and before `confirm`.
- `src/app/layout/SideNav.tsx`: `ICONS['/ui-text']`, `ICONS['/activity-library']`.
- `src/features/languages/components/LanguagesPage.tsx`: `remove` sets `changed.current` before the reload; the focus
  effect puts focus on the filter group, or on "Add language" when the list is empty.
- `src/features/inventory/model/buildTree.ts`: `gameTitle(item)`; `ItemLine.tsx` names the buttons
  "<label> v<n> of <game>", and `PreviewThumb.tsx` its preview button "Preview <label> v<n> of <game>".
- Wording: `UploadCards.tsx`; the UI text empty texts by role (`noUiText`, `noEnglishUiText` in `model/uiText.ts`,
  used by `UiTextPage.tsx` and `UiTextAuditPanel.tsx`); `UiTextDialog.tsx`'s title and key from the saved record;
  `confirm-dialog.tsx` without a hidden copy of the title.

## Project Structure

```text
specs/150-small-web-fixes/   spec.md, plan.md, research.md, tasks.md, checklists/requirements.md, test-plan.md (last)
```

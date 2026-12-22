# Implementation Plan: The web app says what the next Publish ships: the pinned versions

**Branch**: `148-pinned-versions` | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#148

## Summary

Read the API's `pinnedBy` on content items and show it on Content versions in place of the newest-version mark; reword
the upload messages; drop the Activity library's "Next Publish" chip; make the mock give `pinnedBy` from its
manifests and publish the language manifests' pins, as the API has since its #121.

## Technical Context

React 19, TypeScript strict, MUI, Jest with Testing Library and `jest-axe`. No new dependency, no new route, no API
change: `ContentItem.pinnedBy` is in the API contract since #121 and in the web snapshot
(`src/test/contract/openapi-schemas.json`) already.

## Constitution Check

- I. Strict types: `pinnedBy` is a required readonly array on `InventoryItem` (empty = none), decoded field by field.
- II. Features: `src/features/upload`, `src/features/inventory`, `src/features/activity-library`; the client and the
  mock in `src/shared/api`. No import across features' internals.
- III. Tests first: each task's `it(...)` cases fail before its code; the old expectations ("goes live on next
  Publish", "Next Publish" on the newest version, "It goes live on the next Publish.") are replaced in the same task;
  `model/newestVersions.spec.ts` goes with its module. Each rule is tested once at its lowest layer (TESTSPEC 2.2): the
  decode in `http/dto.spec.ts`, the mock in its specs, the badge's words in `inventory/model/pinnedBy.spec.ts`, the
  badge on the page in `InventoryPage.spec.tsx`, the messages in `UploadCards.spec.tsx`; `App.spec.tsx` waits for an
  upload's success by its first sentence only.
- IV. Gates: fast mode per commit (`Gates (fast mode): …`); the full run once at the end on the pushed head (the
  person's rule for this issue).
- V. UI: the badge is the shared `Badge` (`default` variant, grey: pinned is not shipped).
- VI. Accessibility: the badge is text; when it leaves names out (more than three manifests) it is focusable, and the
  full list shows in a tooltip on hover and keyboard focus and is its description, as `LocalTime` does (T012, after
  the review). Existing axe checks on Content versions and the Activity library stay.
- VII. No new chunk; `UploadCards.tsx` and `ItemLine.tsx` stay in their lazy sections.
- VIII. Spec Kit straight through; the living documents in the last tasks, body and fragment, one commit each.
- IX. No dependency.

## Design

- `src/shared/api/types.ts`: `PinningManifest { id, name, langCode }`; `InventoryItem.pinnedBy: readonly
  PinningManifest[]`. `TierSummary`'s comment no longer says the newest is what the next Publish uses.
- `src/shared/api/http/dto.ts`: `inventoryItem` decodes `pinnedBy` with `withDefault(array(object({ id, name,
  langCode })), [])`. The upload answers (`http/uploads.ts`) use the same decoder: absent there, so none.
- `src/shared/api/mock/db.ts` / `catalog.ts`: `toInventoryItem` takes the item's `pinnedBy` from
  `manifestsPinning`; `inventory` makes the language manifests first (`ensureLanguageManifests`), and so does each
  upload before it adds its version, so a new upload is never pinned by a manifest made after it.
- `src/shared/api/mock/revisions.ts`: `currentApps` reads each Active language's language manifest that is not in
  Development (made first) and keeps its visible games (on, no problem), with their pinned item ids; Publish records
  those ids as live (`newestOfEachSlot` removed); `previewOf(db, now)`. The seed's revision files name apps by the
  API's app ids (`<engine>:<book>::<lang>` for a book game).
- `src/features/upload/components/UploadCards.tsx`: `uploadedMessage(what, version, where)`: "… uploaded (v<n>).
  Publish doesn't ship it until <a manifest | <Language>'s manifest> pins it: …, on Manifests."
- `src/features/inventory/model/pinnedBy.ts` (new, pure): the badge's text ("Pinned by A, B and C", "… and <n> more")
  and its tooltip (every name). `ItemLine.tsx` shows it from `item.pinnedBy`; `InventoryPage.tsx` passes nothing new.
  `model/newestVersions.ts` and its spec are removed.
- `src/features/activity-library/components/VersionsTable.tsx`: no chip.

## Project Structure

```text
specs/148-pinned-versions/   spec.md, plan.md, research.md, tasks.md, checklists/requirements.md, test-plan.md (last)
src/features/inventory/model/pinnedBy.ts, pinnedBy.spec.ts   (new)
src/features/inventory/model/newestVersions.ts, newestVersions.spec.ts   (removed)
```

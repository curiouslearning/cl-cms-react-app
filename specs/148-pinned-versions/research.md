# Research: what the next Publish ships, and what the web app says about it

All read on 2026-12-22, web `develop` `9434450`, API `develop` `a983467`. Nothing run.

## R1. The rule since API #121

- Publish ships each language manifest's games that ship, with the versions they pin (API spec 121; PRD R-29
  rewritten). A new upload changes no manifest (FR-010); adding a game pins the newest ready version of each part
  (FR-008); moving a pin takes an existing, ready version of the same part (FR-009).
- Since #122 a language manifest in Development is skipped; one in QA ships and becomes Production; the language must
  be Active.
- Since #124 the Apps tab is a view of the language manifest: a game with a language pack that the manifest does not
  list shows under "Removed" (and on Manifests as "available to add"); switching it on adds it at the end, pinned to
  the newest version of each part.

## R2. What the API sends

- `ContentItem.pinnedBy` (`docs/openapi.yaml`, `ContentItem`): "the manifests that pin this version (list, get and the
  notes change only); absent when none does", items `{ id, name, langCode }`, all required. The web snapshot has it.
- The upload answer (`POST /api/content-items`) carries the item without `pinnedBy` (a new upload is never pinned).
- The activity library's `TierVersion` has no pin data (decided: no new API data; the chip is removed).
- A delete of a pinned version is 409 `VERSION_IS_PINNED`, before the live check; a live, unpinned one is 409
  `VERSION_IS_LIVE` unless forced. "Live" is what the live revision references (`content-items.service.ts:278`).

## R3. What the web app said (old rule, spec 023)

- Upload toast: "<What> uploaded (v<n>). It goes live on the next Publish." (`UploadCards.tsx:141`).
- Content versions: a green badge "goes live on next Publish" on the newest version of each slot
  (`ItemLine.tsx:58`-`:62`, `model/newestVersions.ts`, `InventoryPage.tsx:45`-`:46`).
- Activity library: a green "Next Publish" chip on the newest row of a versions table (`VersionsTable.tsx:28`-`:32`).
- The mock's Publish: the newest version of each slot is live (`mock/revisions.ts`, `newestOfEachSlot`), and the apps
  that ship are the language packs on the old `production` channel (DEVSPEC 27).

## R4. Options put to Bernhard on 2026-12-22 (he chose 1a, 2a and 3a)

1. The language-pack message, when the upload's answer doesn't say whether the game is in the language's manifest:
   (a) one sentence naming both routes, no extra request; (b) read the language's manifest after the upload and name
   the route that applies (one more request; (a) when it fails).
2. A version pinned by many manifests: (a) three names and "and <n> more", every name in the tooltip; (b) every name.
3. The mock's Publish: (a) ship the language manifests' pins (the preview's contents change on the sample data: English
   adds Word Garden "Big Tree", Swahili drops Word Garden "The Fox", which has no icon; counts unchanged, 6 apps in 3
   languages); (b) only the live versions follow the pins; (c) unchanged.

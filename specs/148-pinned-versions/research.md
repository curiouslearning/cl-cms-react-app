# Research: what the next Publish ships, and what the web app says about it

Read at web `develop` `9434450` and API `develop` `a983467`. Nothing run.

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
- The activity library's `TierVersion` has no pin data (no new API data: the chip is removed).
- A delete of a pinned version is 409 `VERSION_IS_PINNED`, before the live check; a live, unpinned one is 409
  `VERSION_IS_LIVE` unless forced. "Live" is what the live revision references (`content-items.service.ts:278`).

## R3. What the web app said (old rule, spec 023)

- Upload toast: "<What> uploaded (v<n>). It goes live on the next Publish." (`UploadCards.tsx:141`).
- Content versions: a green badge "goes live on next Publish" on the newest version of each slot
  (`ItemLine.tsx:58`-`:62`, `model/newestVersions.ts`, `InventoryPage.tsx:45`-`:46`).
- Activity library: a green "Next Publish" chip on the newest row of a versions table (`VersionsTable.tsx:28`-`:32`).
- The mock's Publish: the newest version of each slot is live (`mock/revisions.ts`, `newestOfEachSlot`), and the apps
  that ship are the language packs on the old `production` channel (DEVSPEC 27).

## R4. Alternatives not taken

1. The language-pack message: reading the language's manifest after the upload to name the one route that applies
   costs one more request per upload. One sentence naming both routes is used (spec.md, Decisions).
2. A version pinned by many manifests: every name on the badge grows without limit. The badge names three, then
   "and <n> more", with every name in its tooltip.
3. The mock's Publish: making only its live versions follow the pins, or leaving it, keeps it publishing by the old
   channel. It ships the language manifests' pins; on the sample data the preview keeps 6 apps in 3 languages but
   changes two (English adds Word Garden "The Big Tree"; Swahili drops Word Garden "The Fox", which has no icon).
4. Two manifests with one name: adding the language to manifests that aren't a language's own ("Pilot (sw)") is not
   done; names are shown as the API gives them.

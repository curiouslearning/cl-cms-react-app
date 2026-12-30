# Research: Groups screen

- **R1. Page shape.** Decision: two panels under `/groups` and `/groups/:id`, one at a time below `lg`, as Manifests.
  Rationale: the same people use both pages. Rejected: a table with a separate page, as the list would be lost.
- **R2. Purpose and state words.** Decision: export `purposeLabel` and `stateLabel` from the manifests feature's
  `index.ts`, whose page is loaded lazily by another entry (`sectionLoaders`). Rejected: a copy in `groups`, which would
  drift. If the import pulls the Manifests page into the Groups chunk, the two model files are the only code shared.
- **R3. Which manifests can be given.** Decision: `gameManifests.list()`, without language manifests and those the group
  lists. A manifest in any state may be given (the API decides what ships).
- **R4. Counting languages.** Decision: from the group's `manifests`, which the list answer already holds.
- **R5. Copying the code.** Decision: the clipboard, with a message either way; the code is always selectable text.

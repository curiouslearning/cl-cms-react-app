# Data model: Manifests page (client types in `src/shared/api/types.ts`)

- `GameManifestPurpose`: `language | study | pilot | other`.
- `GameManifestSummary`: `id`, `purpose`, `langCode`, `name`, `description`, `version`, `entryCount`, `visibleCount`,
  `problemCount`, `createdAt`, `createdBy`, `updatedAt`, `updatedBy`.
- `GameManifest`: summary + `entries: GameManifestEntry[]` + `available: AvailableGame[]`.
- `GameManifestEntry`: `appKey`, `appId`, `engine`, `book | null`, `position`, `title`, `defaultTitle`,
  `isDefaultTitle`, `enabled`, `parts: ManifestPart[]` (API `packs`), `hasIcon` (from `icon`), `problems:
  ManifestProblem[]`, `visible`, `check: { status: LanguageAppCheckStatus; message: string | null } | null`.
- `ManifestPart`: `kind: ItemKind`, `pinned: { id, version, ready } | null`, `newest: { id, version } | null`,
  `newerAvailable`.
- `ManifestProblem`: `AppProblem | { code: 'pinned-version-missing'; kind: ItemKind; itemId: string }`.
- `AvailableGame`: `appKey`, `engine`, `book | null`, `defaultTitle`, `newest: { kind, id, version }[]`.
- Mock record `GameManifestRecord` (`db.gameManifests`): the summary's stored fields and `entries: { appKey,
  engine, book, title | null, enabled, pins: Record<ItemKind, string | null> }[]`.

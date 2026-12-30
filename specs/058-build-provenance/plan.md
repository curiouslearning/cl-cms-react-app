# Implementation Plan: Build provenance, first part (web)

**Spec**: [spec.md](spec.md). No new library.

- **Client**: `content.item(id)` and `content.provenance(id, { revision, langCode })`, their decoder, fixtures against the
  refreshed contract snapshot, and the mock (a Publish records, a rollback copies, an upload keeps its checksum and role).
- **Version page**: `src/features/inventory/components/VersionPage.tsx`, in the inventory chunk, route
  `/inventory/versions/:id`, linked from the version number in `ItemLine`.
- **Snapshot page**: `src/features/library/components/SnapshotPage.tsx`, in the library chunk, route
  `/library/snapshots/:id`, on the existing `library.snapshot(id)`.
- **Tests**: decoder and mock specs, a spec per page, both addresses in the accessibility sweep.
- **Constitution**: strict types, lazy routes, shared building blocks (`PageHeader`, `TitledPanel`, `Table`,
  `StatusChip`), axe in the sweep. No deviation.

# Plan: Audio as a managed asset (web)

**Spec**: [spec.md](spec.md). No new library.

- **Client** (`src/shared/api`): `AudioVersion`; `LibraryApi.audioVersions(assetId)`; an optional `note` on the word,
  syllable, sentence and sound audio uploads (`fileForm(file, note)`); `MediaDraft.note`.
- **Mock** (`mock/audioVersions.ts`): `db.audioVersions`, one row per recording; the served one is the version holding the
  asset's own `StoredFile`. A served recording nothing recorded becomes a version first, uploader and time null.
- **Panel**: `AssetRecordings.tsx`, a `PanelSection` "Recordings" with a "Show recordings" toggle (`aria-expanded`), after
  the item's audio or sounds. Native players, as the drafts have. It reloads when the panel's asset is read again.
- **Note**: `src/shared/ui/note-field.tsx`, used by `AssetAudio` and by `MediaFile` when its `noted` is set (a letter's
  sounds only, not pictures).
- **Constitution check**: feature-driven (library, graphemes, shared), tests first, accessible (axe), start-up bundle
  unchanged (the library is a lazy route).

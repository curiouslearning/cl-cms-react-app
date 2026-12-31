# Plan: Play a game with the library as it is now

**Spec**: [spec.md](spec.md). No new dependency.

- `shared/api`: `content.draftPreviewInfo(langCode, appKey, contentId?)` posts to
  `/api/languages/:code/apps/:appKey/previews` and checks the entry as `previewInfo` does. `DraftPreviewInfo` is a
  `PreviewInfo` with the document that plays and those it could. The mock answers from its app list and contents.
- `features/preview`: the dialog's body takes how to create its preview, so `PreviewDialog` (a pack) and
  `DraftPreviewDialog` (a language's game) share it. The draft's note and its choice of document sit above the body, which
  starts again when the document changes.
- `features/languages`: "Play draft" on each row that is not removed; `languages` now uses `preview`.

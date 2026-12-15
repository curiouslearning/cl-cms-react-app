# Data model: Small web screen fixes

No API data changes. Two client-side shapes:

- **Unsaved entry** (`src/shared/ui/unsaved-changes.tsx`): `{ description: string } | null` held by the provider for the
  page that has unsaved edits (at most one page at a time). `description` is the sentence shown in "Discard your
  changes?".
- **Marked history entry**: the router's own `history.state` plus `cmsUnsaved: true`, present only while a page has
  unsaved edits.
- **Language form return address**: `location.state.from`, a string starting with `/languages/`; anything else means
  `/languages`.

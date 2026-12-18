# Data model: Requirements screens (Git Issue #75)

No new data. The change removes one client call and re-points links.

- **RequirementScope** `{ engineSlug, coreSlug | null }`: a game's list or a book's. Unchanged.
- **RequirementCheck**: the answer of `dryRun` (and formerly `check`). Kept for `dryRun`.
- **Pick** (activity library): `engine`, `book`, `language` in the address. The redirect maps the old page's query
  onto it one to one.

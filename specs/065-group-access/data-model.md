# Data model: Groups screen

The page stores nothing. It shows `Group` as the API answers it:

- `Group`: `id`, `code`, `name`, `description`, `status` (`open`, `closed`), `version`, `manifests`, `createdAt`,
  `createdBy`, `updatedAt`, `updatedBy`.
- `GroupManifest`: `langCode`, `manifestId`, `name`, `purpose`, `state`, `version`, `givenAt`, `givenBy`; by language.

Rules checked before sending: the code (3 to 32 lower-case letters, digits and single inner hyphens), a name (1 to 200
characters, trimmed), a description (at most 2000). Every other rule is the API's; its reason is shown.

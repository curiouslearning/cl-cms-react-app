# Research: Language pack upload requires the app icon

No `NEEDS CLARIFICATION` remained in the technical context. These are the decisions and what they rest on.

## R1. Where the check lives

- **Decision**: in `LanguagePackCard.submit`, right after the language check:
  `if (!png) return toast.show('Choose an app icon PNG', 'error')`.
- **Rationale**: it is how every upload card refuses a missing input today ("Choose a ZIP", "Pick a reserved engine",
  "Pick a language…"). The API only refuses after the ZIP has been sent, so checking in the form saves the editor
  that wait.
- **Alternatives**: the HTML `required` attribute (no card uses it, the browser's bubble does not match the toast,
  and jsdom's support for blocking submit is uneven); a check in `uploads.ts` that throws (the type already makes it
  impossible, and a runtime check would duplicate it).

## R2. Label wording

- **Decision**: "App icon PNG".
- **Rationale**: required fields in these cards have plain labels ("ZIP file", "Language", "Core title"); only
  optional ones say "(optional)". AC1 asks for no "(optional)". Tests that look the field up by label change with it.
- **Alternatives**: "App icon PNG (required)": no other always-required field says "(required)" (only conditional
  ones do: "Title (required on first upload)"). Left as an open question for review.

## R3. Order of checks

- **Decision**: ZIP, then language, then icon; first missing one is reported.
- **Rationale**: keeps the existing two checks and their tests as they are. The server checks the icon before the
  core, but the core is not checked in the form at all, so the order among form checks is a free choice.

## R4. The type

- **Decision**: `LanguagePackUpload.icon: File`.
- **Rationale**: AC4; with `exactOptionalPropertyTypes` and no `null`, the compiler rejects every caller that would
  send a pack without an icon. The generic `upload()` helper in `uploads.ts` keeps `icon: File | null = null` because
  engine and core uploads have no icon; its fingerprinting (`iconId`) is unchanged.

## R5. The mock API

- **Decision**: `hasIcon: true` for every language pack the mock stores; no extra runtime refusal.
- **Rationale**: the mock is typed by `CmsApi`, so it can no longer receive a pack without an icon; a runtime branch
  for it would be dead code.

## R6. Showing a server refusal (AC5)

- **Decision**: no code change; add a test that injects an `uploadLanguagePack` rejecting with
  `new ApiError('A language pack needs its icon. Attach a PNG as the "icon" field.', 400)` and expects that text.
- **Rationale**: the card already toasts `errorMessage(e)`; the transport already builds that `ApiError` from the
  envelope (see plan, "Verified API contract"). Injecting one `api.uploads` member is the T040 test's pattern.

## R7. Older spec documents

- **Decision**: add a dated one-line note to spec 001 (US5 intro), spec 003 research R10 and spec 003
  `contracts/http-mapping.md` (the `uploadLanguagePack` row), pointing to spec 019. Leave spec 003's `test-plan.md`
  unchanged (a dated record).
- **Rationale**: the repo already marks changed decisions in place ("Superseded by …" in specs 003, 008, 017) rather
  than rewriting them.

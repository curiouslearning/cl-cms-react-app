# Research: Language pack upload requires the app icon

No `NEEDS CLARIFICATION` remained in the technical context. These are the decisions and what they rest on. Wording in
R2 and R8, the 2 MB form check (R8) and the older-spec notes (R7) were **accepted by Miguel on 2026-11-19**.

## R1. Where the checks live

- **Decision**: in `LanguagePackCard.submit`, right after the language check:
  `const png = icon.get()`, then
  `if (!png) return toast.show('Choose an app icon (PNG). Every new version needs one.', 'error')`, then
  `if (png.size > MAX_ICON_BYTES) return toast.show('The app icon must be 2 MB or smaller.', 'error')`.
- **Rationale**: it is how every upload card refuses a missing input today ("Choose a ZIP", "Pick a reserved engine",
  "Pick a language…"). The API only refuses after the ZIP (up to 200 MB) has been sent, so checking in the form saves
  the editor that wait, for a missing icon (400) and for an oversized one (413) alike.
- **Alternatives**: the HTML `required` attribute (no card uses it, the browser's bubble does not match the toast, and
  jsdom's support for blocking submit is uneven); a check in `uploads.ts` that throws (the type already makes a
  missing icon impossible, and a runtime check would duplicate it).

## R2. Title, label and hint (accepted by Miguel, 2026-11-19)

- **Decision**: title and region name "Upload language pack (ZIP + app icon)"; label "App icon (PNG)"; hint under the
  field "Needed for every new version. Without it, the app is hidden from learners.", as the input's
  `aria-describedby`.
- **Rationale**: required fields in these cards have plain labels; only optional ones say "(optional)", so AC1 is met
  by dropping it. The hint says why the icon is needed and covers the "new version of a pack that already has an icon"
  case (the server does not copy the earlier icon). The hint reuses the cards' existing secondary-text Typography
  (plan, "Hint under a field"); no new component.
- **Alternatives**: "App icon PNG (required)": no other always-required field says "(required)" (only conditional ones
  do, for example "Title (required on first upload)").

## R3. Order of checks

- **Decision**: ZIP, then language, then icon presence, then icon size; first problem is reported.
- **Rationale**: keeps the existing two checks and their tests as they are. The server checks the icon before the
  core, but the core is not checked in the form at all, so the order among form checks is a free choice.

## R4. The type, and the idempotency fingerprint

- **Decision**: `LanguagePackUpload.icon: File` in `src/shared/api/types.ts`. The client's idempotency fingerprint in
  `uploads.ts` keeps the icon's identity (`iconId`) as it does today.
- **Rationale (type)**: AC4; with `exactOptionalPropertyTypes` and no `null`, the compiler rejects every caller that
  would send a pack without an icon. The generic `upload()` helper keeps `icon: File | null = null` for engine and
  core uploads.
- **Rationale (fingerprint)**: the server binds an `Idempotency-Key` to `kind`, `engineSlug`, `bookSlug` and
  `langCode` only (express-api `content-items.uploads.ts` `fingerprintOf`, lines 94–99), not to the icon. The client
  includes the icon, so picking a different icon after an uncertain first attempt (no answer, 5xx) starts a new key.
  - Cost: if the first attempt was in fact stored, the retry stores a second version (with the new icon). The newest
    version wins, so the editor still gets what they meant; the extra version is visible in Inventory.
  - The alternative (reuse the key when only the icon changed) would make the server replay the first stored item and
    silently drop the new icon: the editor sees success but the app keeps the old icon. That is worse.
  - So the behavior stays; this is the reasoning, recorded for review.

## R5. The mock API

- **Decision**: `hasIcon: true` for every language pack the mock stores; no extra runtime refusal.
- **Rationale**: the mock is typed by `CmsApi`, so it can no longer receive a pack without an icon; a runtime branch
  for it would be dead code. Consequence for tests: after T003 the mock's stored `hasIcon: true` no longer proves the
  card sent an icon, so the card test asserts on a spy instead (R6).
- **Not changed**: the mock still auto-adds uploads to "all-development", which the server stopped doing in express-api
  spec 028 (`autoAddedTo` always `null`). Pre-existing mismatch, follow-up ticket (plan, "Follow-ups").

## R6. Proving the icon is sent (AC3) and the server message is shown (AC5)

- **AC3**: the card test injects a spy for `api.uploads.uploadLanguagePack` (wrapping the mock, the T040 pattern) and
  asserts it was called with `expect.objectContaining({ icon: expect.any(File) })`. At HTTP level,
  `App.spec.tsx` "uploads a language pack with its icon to the server" already asserts
  `upload?.form?.get('icon')` is a `File` (line 502).
- **AC5**: the form can no longer send a pack without an icon, so the realistic server refusal is a non-PNG file
  forced past the picker (`accept="image/png"` is only a hint): 400 `The icon is not a PNG image`.
  - Card level: inject `uploadLanguagePack` rejecting with `new ApiError('The icon is not a PNG image (request r-1)', 400)`
    and assert the toast **contains** `The icon is not a PNG image`.
  - HTTP level (`App.spec.tsx`, next to the upload test): `renderHttpApp` with `POST /api/content-items` answering
    400, header `X-Request-Id: r-1`, body `fx.errorJson('BAD_REQUEST', 'The icon is not a PNG image')`; expect
    `The icon is not a PNG image (request r-1)`.
- **Rationale**: the card already toasts `errorMessage(e)` and the transport already builds the message with the
  request id suffix, so AC5 needs tests, not code. Matching by "contains" keeps the card test independent of the suffix.
- **Known limitation**: the server's missing-icon text ("… Attach a PNG as the "icon" field.") is developer-facing.
  The CMS never triggers it now; rewording it would be an API follow-up, out of scope.

## R7. Older spec documents

- **Decision**: add a dated one-line note pointing to spec 019 in spec 001 (`spec.md`, US5 intro; `contracts/cms-api.md`
  line 68, `icon?` for `uploads.uploadLanguagePack`) and spec 003 (`research.md` R10; `contracts/http-mapping.md`, the
  `uploadLanguagePack` row). Leave spec 003's `test-plan.md` unchanged (a dated record).
- **Rationale**: the repo already marks changed decisions in place ("Superseded by …" in specs 003, 008, 017) rather
  than rewriting them.

## R8. Icon size check (accepted by Miguel, 2026-11-19)

- **Decision**: `MAX_ICON_BYTES = 2 * 1024 * 1024` in `src/features/upload/model/uploadRules.ts`; refuse when
  `size > MAX_ICON_BYTES` with "The app icon must be 2 MB or smaller."
- **Rationale**: the server refuses an icon over 2 MiB with 413 `PAYLOAD_TOO_LARGE` (`DEFAULT_UPLOAD_LIMITS.icon`,
  `multipart.ts` `file.size > limit`), but only after streaming the whole body. `src/shared/lib/media.ts` already does
  the same early size check for phonics media; its `MAX_MEDIA_BYTES` (5 MB) is a different limit, so it is not reused.
  The constant stays in the upload feature until a second consumer exists (constitution II).

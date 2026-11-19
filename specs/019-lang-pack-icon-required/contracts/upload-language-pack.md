# Contract: language pack upload (consumed, not changed)

Source of truth: `cl-cms-express-api` `origin/main` `0e3f984` (CLT-206, PR #20). Verified by reading the code, its
Gherkin scenarios and `docs/openapi.yaml`; not exercised against a running API.

## Request

`POST /api/content-items`, `multipart/form-data`, header `Idempotency-Key: <uuid>`

| Part | Required | Notes |
| ---- | -------- | ----- |
| `kind` | yes | `lang` |
| `engineSlug` | yes | initialized engine |
| `langCode` | yes | known language |
| `bookSlug` | core-level engines only | omitted for two-tier engines |
| `versionNotes` | always sent by this app (may be empty) | |
| `file` | yes | ZIP, at most 200 MB |
| `icon` | **yes (since CLT-206)** | PNG, at most 2 MiB (2 097 152 bytes) |

The server's idempotency fingerprint is `kind`, `engineSlug`, `bookSlug`, `langCode`; the icon is not part of it
(research R4).

## Responses this feature relies on

- `201` / `200` (dedupe): `{ item, autoAddedTo, deduped }`, unchanged (`autoAddedTo` is always `null` since
  express-api spec 028).
- `400` without `icon` (the CMS form no longer sends this):

  ```json
  { "error": { "code": "BAD_REQUEST", "message": "A language pack needs its icon. Attach a PNG as the \"icon\" field." } }
  ```

- `400` with a non-PNG `icon`: same envelope, message `The icon is not a PNG image`.
- `413` with an `icon` over 2 MiB: code `PAYLOAD_TOO_LARGE`, message `"icon" is larger than 2097152 bytes` (the form
  refuses such an icon first).

Every answer carries an `X-Request-Id` header. A refused upload stores nothing.

## Client mapping (this repo)

`uploads.uploadLanguagePack(u: LanguagePackUpload)` with `u.icon: File` → `form.append('icon', u.icon, u.icon.name)`.
A 400 or 413 becomes `ApiError('<message> (request <id>)', status)` and is a definite refusal (the idempotency key is
dropped); the card shows the message in an error toast.

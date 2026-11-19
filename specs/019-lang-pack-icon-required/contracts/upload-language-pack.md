# Contract: language pack upload (consumed, not changed)

Source of truth: `cl-cms-express-api` `origin/main` `0e3f984` (CLT-206, PR #20). Verified by reading the code and its
Gherkin scenarios; not exercised against a running API.

## Request

`POST /api/content-items`, `multipart/form-data`, header `Idempotency-Key: <uuid>`

| Part | Required | Notes |
| ---- | -------- | ----- |
| `kind` | yes | `lang` |
| `engineSlug` | yes | initialized engine |
| `langCode` | yes | known language |
| `bookSlug` | core-level engines only | omitted for two-tier engines |
| `versionNotes` | always sent by this app (may be empty) | |
| `file` | yes | ZIP |
| `icon` | **yes (since CLT-206)** | PNG, at most 2 MiB |

## Responses this feature relies on

- `201` / `200` (dedupe): `{ item, autoAddedTo, deduped }`, unchanged.
- `400` without `icon`:

  ```json
  { "error": { "code": "BAD_REQUEST", "message": "A language pack needs its icon. Attach a PNG as the \"icon\" field." } }
  ```

  with an `X-Request-Id` header. Nothing is stored.
- `400` with a non-PNG `icon`: same envelope, message `The icon is not a PNG image`.

## Client mapping (this repo)

`uploads.uploadLanguagePack(u: LanguagePackUpload)` with `u.icon: File` → `form.append('icon', u.icon, u.icon.name)`.
A 400 becomes `ApiError('<message> (request <id>)', 400)` and is a definite refusal (the idempotency key is dropped).

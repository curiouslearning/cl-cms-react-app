# Research: HTTP Client for the CMS API

## R1. Which contract

- **Decision**: `cl-express-api` `docs/openapi.yaml` v0.2.0 and `specs/002-cms-api-contract/contracts/spa-cmsapi-mapping.md`,
  read from the `002-cms-api-contract` branch at commit `95e6962` (not its working tree, which moves).
- **Rationale**: decision D1 makes the API's contract normative for both projects.

## R2. Validating responses without a library

- **Decision**: small decoder combinators in `http/decode.ts`. Each returns the narrowed value or throws
  `DecodeError(path, expected)`. The transport turns that into `ApiError('The CMS server sent an unexpected answer
  (<path>: expected <type>).', status)`.
- **Rationale**: Constitution I forbids `any` and unchecked casts on JSON; decoders do the narrowing once. Extra fields
  are ignored (the contract allows them), so the decoders also strip what `CmsApi` doesn't use.
- **Alternatives**: zod/valibot (a dependency for ~25 flat shapes); trusting the types (violates Constitution I).

## R3. Error mapping

- **Decision**: in this order: `fetch` rejects → `NetworkError({cause})`; 401 → `SessionExpiredError` (the session
  check passes `allow401: true` and reads it as signed out, defensively, since the contract says it never sends one);
  non-2xx → `ApiError(body.error.message ?? 'HTTP <status>', status)`; 204 or empty body where none is expected →
  `undefined`; 2xx with invalid JSON or a failed decoder → the "unexpected answer" `ApiError`.
- **Rationale**: matches `specs/002-resilience/contracts/errors.md` and the contract's single envelope.

## R4. Credentials and origin

- **Decision**: `credentials: 'include'` always (works same-origin and cross-origin); in development the Vite proxy
  makes the API same-origin (D4), so the `SameSite=Lax` cookie is sent. `VITE_API_BASE_URL` stays empty in
  development; production depends on decision M1.
- **Note**: cross-origin would need the API's CORS to allow credentials and the cookie to be `SameSite=None; Secure`.

## R5. Sign-in method from the session's provider

- **Decision**: `session.signIn` is a getter that reflects the provider seen by the last `getSession()`: `mock` →
  `{ kind: 'mock', signInAs }` (`POST /api/session {role}`, answer read as a session); otherwise
  `{ kind: 'redirect', url }`. The session check always runs before the sign-in screen renders (the guards wait for
  it), so the getter has the provider by then.
- **Why a getter**: `CmsApi.session.signIn` is a synchronous property (spec 001); making it async would change the
  sign-in page. `withSessionGuard`'s proxy passes property reads through, so the getter keeps working behind it.
- **Google URL**: the contract has no Google sign-in endpoint yet (F-LATER-1). The redirect points at
  `${baseUrl}/api/session/google` as a placeholder, listed as a mismatch.

## R6. `manifests.publicUrl` is synchronous

- **Decision**: remember `publicUrl` per id from every manifest answer (list, get, create, update); fall back to
  `${publicBaseUrl}/static/manifests/<id>.json` when the delivery status has been read, else `''`.
- **Rationale**: the editor reads the manifest before rendering its address, so the remembered value is always there
  in practice. The fallback is the contract's documented formula.

## R7. Stubs for backend spec 003

- `uploads.*` and `content.previewInfo` reject with `NotImplementedError('<operation>')` (the existing placeholder
  behavior; the pages show the message).
- `content.iconUrl` returns `data:image/gif;base64,` (an empty, unloadable image), so `PreviewThumb`'s `onError`
  fallback shows the play glyph. Returning a guessed path would send requests to an endpoint that doesn't exist yet.

## R8. Dev proxy and settings

- **Decision**: `vite.config.ts` reads `CMS_API_PROXY_TARGET` with `loadEnv(mode, cwd, '')` (no `VITE_` prefix, so it
  never reaches the bundle) and proxies `/api` and `/health` for both `server` and `preview`.
- `ImportMetaEnv` declares `VITE_API_MODE?: 'mock' | 'http'` and `VITE_API_BASE_URL?: string`.

## R9. Contract tests

- **Decision**: a `fakeFetch(routes)` helper (`src/test/fakeFetch.ts`, test-only) records calls (method, URL, headers, credentials,
  parsed body) and answers from a route table with status and JSON. Each namespace spec checks, per method: the
  verb, path and query, the body, the decoded result, and one error mapping; the transport spec covers every error
  kind once.

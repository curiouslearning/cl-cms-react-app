# Contract: error kinds every `CmsApi` implementation reports

**Audience**: the HTTP client (spec 003) and the mock. **Code**: `src/shared/api/errors.ts`. This extends the
"Errors" rules in [001 contracts/cms-api.md](../../001-cms-frontend/contracts/cms-api.md).

| Situation | Reject with |
| --------- | ----------- |
| `fetch` itself rejects (no connection, DNS, CORS failure, aborted by a timeout) | `new NetworkError()`; pass the original as `cause` |
| HTTP 401 | `new SessionExpiredError()` |
| Any other non-2xx | `new ApiError(message, status)`, message from the body's `error` or `message`, else `HTTP <status>` |
| A 2xx whose body isn't the expected shape (not JSON, wrong type, missing fields) | `new ApiError('The CMS server sent an unexpected answer…', status)`; never resolve with it |

Pages never inspect these classes except through `errorMessage()` / `isNotFound()`. `SessionProvider` is the only
place that tells them apart, at start-up:

- session answer with `user: null`, or `SessionExpiredError` → signed out (sign-in screen);
- anything else, including a malformed session answer (checked again in `features/auth/model/sessionInfo.ts`) →
  "Can't reach the CMS server" screen with Retry.

The server must therefore answer the session check with **200 and no user** when nobody is signed in (sent to the API
contract review in `cl-cms-express-api`).

## Mock controls (`MockControls`, also `window.cmsMock` in dev)

| Control | Effect |
| ------- | ------ |
| `failNext(message)` | The next call rejects with `ApiError(message, 500)` (unchanged) |
| `failNextNetwork()` | The next call rejects with `NetworkError` (new) |
| `setOffline(offline)` | While `true`, every call rejects with `NetworkError` (new) |
| `expireSession()` | Ends the session (unchanged) |

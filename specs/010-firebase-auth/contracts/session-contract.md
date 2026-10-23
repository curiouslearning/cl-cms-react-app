# Session contract: Firebase sign-in (cl-cms-app 010 ⇄ cl-cms-express-api 012)

Source: the orchestrator's task (2026-10-21). The API implements this in parallel on `012-firebase-auth`. The frontend
builds against it with fixtures (`src/test/contractFixtures.ts`) and the in-browser mock.

## Endpoints

### Read the session: `GET /api/me` (see A1)

`200` with `Session`:

```jsonc
{
  "authenticated": false,
  "provider": "firebase",              // 'mock' | 'firebase' (the old 'google' placeholder is gone)
  "user": null,                        // or { email, name, picture, role } when authenticated
  // Present when provider === 'firebase', whether authenticated or not:
  "firebase": {
    "apiKey": "AIza…",
    "authDomain": "cms-auth.firebaseapp.com",
    "projectId": "cms-auth",
    "tenantId": null                   // a string for a common (multi-tenant) project
  }
}
```

The client requires `firebase` with all four keys when `provider` is `firebase` (`tenantId` string or `null`); a
missing or malformed object is an unexpected answer. With `provider: "mock"` a `firebase` key is ignored.

### Sign in with Google: `POST /api/session`

Request (provider `firebase`): `{ "idToken": "<Firebase ID token>" }`

| Answer | Meaning | What the CMS shows |
| ------ | ------- | ------------------ |
| `200` `Session` + session cookie (confirmed; mock sign-in keeps `201`) | signed in | continues to the return page |
| `400` | malformed request | the server's message, retryable |
| `401` | invalid, expired or unverified token | "couldn't be verified, try again" (not "session expired") |
| `403` | valid Google account, not on the CMS allowlist | "<email> isn't allowed in the CMS" + how to get access |
| `429` | rate limited | the server's message with "try again in N s" |
| `503` `SERVICE_UNAVAILABLE` | the API can't fetch Google's public keys | "Google sign-in is temporarily unavailable, try again in a moment" (retryable, not a refused token) |

Mock provider: `{ "role": "admin" | "user" | "contributor" }` → `201 Session`, unchanged.

### Sign out: `DELETE /api/session`

`204`, clears the cookie. Unchanged. The CMS also signs out of Firebase in the tab.

## Assumptions the API must match

- **A1. Confirmed.** The read stays `GET /api/me` (the API chose the same); `/api/session` has `POST` and `DELETE`.
- **A2. Confirmed.** `firebase` is sent on **every** `GET /api/me` answer while the provider is firebase, signed in or
  not, and on the `POST /api/session` success answer (the client reads it from either). `name` and `picture` are kept
  on the server session, so they survive reloads.
- **A3.** The 403 body is the usual error envelope; the client doesn't need the email in it (it shows the email Google
  returned).
- **A4.** CORS for separate origins (deployed sites) is unchanged: `POST /api/session` with a JSON body is a
  credentialed CORS request from the app's origin.
- **A5.** The Firebase project must list the CMS's origins (`cms-test.…`, `cms-next.…`, `localhost` for development)
  as authorized domains, and its `authDomain` must serve Firebase's auth handler. That is project configuration, not
  CMS code. For the test environment the devops Firebase module sets them (localhost, the test Hosting domain,
  cms-test).

# Data Model: CMS Resilience

No server data changes. This feature adds one client-side state and one error kind.

## Session state (`features/auth/components/session-context.ts`)

```ts
type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out'; configured: boolean; expired: boolean }
  | { status: 'signed-in'; configured: boolean; user: SessionUser }
  | { status: 'unavailable'; message: string; retrying: boolean } // new
```

`SessionContextValue` gains `retry(): void`.

| From | Event | To |
| ---- | ----- | -- |
| loading | session answer with a user | signed-in |
| loading | session answer with no user, or `SessionExpiredError` | signed-out (`expired: false`) |
| loading | any other failure | unavailable (`retrying: false`, `message` = the error's message) |
| unavailable | `retry()` | unavailable (`retrying: true`) |
| unavailable (retrying) | session answer / failure | as from loading (a failure keeps `unavailable`, with the new message and `retrying: false`) |
| signed-in | any call rejects with `SessionExpiredError` | signed-out (`expired: true`) (unchanged) |
| signed-in | sign-out succeeds | signed-out (`expired: false`) (unchanged) |
| signed-in | sign-out fails | signed-in (unchanged; the layout shows a toast) |

A `retry()` while `retrying` is already true does nothing.

## Error kinds (`shared/api/errors.ts`)

| Class | `status` | Meaning | Who handles it |
| ----- | -------- | ------- | -------------- |
| `ApiError` | HTTP status or `null` | The server answered with an error | The page (message shown) |
| `SessionExpiredError` (extends `ApiError`) | 401 | The session ended | `ApiProvider` / `SessionProvider` centrally |
| `NotImplementedError` (extends `ApiError`) | `null` | Placeholder method | The page (message shown) |
| **`NetworkError`** (extends `ApiError`, new) | `null` | No answer from the server | `SessionProvider` at start-up (unavailable); otherwise the page (message shown) |

Default `NetworkError` message: "Can't reach the CMS server. Check your connection and try again."

## Route error description (`app/pages/routeError.ts`)

```ts
type RouteErrorInfo =
  | { kind: 'chunk' }                    // code download failed: offer Reload page
  | { kind: 'render'; message: string }  // crash or route error response: offer Try again + Reload page
```

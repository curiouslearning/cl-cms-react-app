# Research: QA Follow-ups

## R1. Why the previous user's page was reused (D-1)

`RequireSession` redirects any signed-out state to `/sign-in` with `state.from` = the current address, and
`RedirectIfSignedIn` sends whoever signs in next there. A deliberate sign-out also goes through that redirect, so the
next person inherits the page. **Decision**: the `signed-out` state says how it ended (`ended: 'none' | 'sign-out' |
'expiry'`, plus `expiredUser` on expiry). The redirect carries `from` (and `for`, the expired user's email) unless
the session was ended on purpose. Deep links (no earlier session) keep spec 001's behavior.

## R2. Local time in tables (D-2)

`fmtShortTime` sliced the ISO string (UTC); `fmtTime` uses `toLocaleString()`. **Decision**: build `YYYY-MM-DD HH:mm`
from the local `Date` getters; the tooltip uses `toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })`,
which includes the zone. Jest sets `process.env.TZ = 'UTC'` in `jest.config.js` (inherited by workers) so table specs
stay deterministic; the format spec changes `process.env.TZ` at run time (Node applies it to `Date` and ICU) to check
a non-UTC zone.

## R3. Request ids (FR-004)

`transport.ts` appends the id only for 5xx and 429 (spec 003 contract). The QA run needed ids for 4xx refusals.
**Decision**: append for every error answer with `X-Request-Id`. A 401 raises `SessionExpiredError`, which no toast
shows, so nothing changes there.

## R4. Outage reasons (FR-005)

| Cause | Reason kind | Sentence |
| ----- | ----------- | -------- |
| `NetworkError` (no answer) | `no-answer` | The CMS server didn't answer. Check your connection, then try again. |
| `ApiError` 502, 503, 504 | `not-responding` | The CMS server isn't responding right now. It may be restarting or overloaded. |
| other `ApiError` with a status | `server-error` | The CMS server reported an error. |
| anything else (malformed answer) | `unexpected` | The CMS server sent an unexpected answer. |

The detail line is the error's own message (for example "HTTP 502 (request …)").

## R5. Upload busy state (FR-006)

MUI's `Button loading` disables the button, which would drop keyboard focus (spec 002/003 require `aria-disabled`
with kept focus). **Decision**: keep our `aria-disabled` button and add a `CircularProgress` start icon while busy, plus
a `role="status"` line "Uploading…". `CircularProgress` is already in the start-up Button chunk, so no size cost.

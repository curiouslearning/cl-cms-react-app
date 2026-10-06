# Research: QA Follow-ups

## R1. Why the previous user's page was reused (D-1)

`RequireSession` redirects any signed-out state to `/sign-in` with `state.from` = the current address, and
`RedirectIfSignedIn` sends whoever signs in next there. A deliberate sign-out also goes through that redirect, so the
next person inherits the page. **Decision**: the `signed-out` state says how it ended (`endedOnPurpose` for a deliberate
sign-out, `expiredUser` with the email on expiry). The redirect carries `from` (and `for`, the expired user's email) unless
the session was ended on purpose. Deep links (no earlier session) keep spec 001's behavior.

## R2. Local time in tables (D-2)

`fmtShortTime` sliced the ISO string (UTC); `fmtTime` uses `toLocaleString()`. **Decision**: build `YYYY-MM-DD HH:mm`
from the local date parts; the tooltip uses `toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })`,
which includes the zone. Both take an optional `timeZone` (default: the browser's), formatted with
`Intl.DateTimeFormat`. Jest sets `process.env.TZ = 'UTC'` in `jest.config.js` (inherited by workers) so table specs
stay deterministic; the format spec passes other zones explicitly (a test can't change the zone at run time: Jest's
`process.env` is a sandboxed copy).

## R3. Request ids (FR-004)

`transport.ts` appends the id only for 5xx and 429 (spec 003 contract). The QA run needed ids for 4xx refusals.
**Decision**: append for every error answer with `X-Request-Id`. A 401 raises `SessionExpiredError`, which no toast
shows, so nothing changes there.

## R4. Outage reasons (FR-005)

| Cause | Reason kind | Sentence |
| ----- | ----------- | -------- |
| `NetworkError` (no answer) | `no-answer` | The CMS server didn't answer. Check your connection. (no detail line) |
| `ApiError` 502, 503, 504 | `not-responding` | The CMS server isn't responding right now. It may be restarting or busy; try again in a moment. |
| `ApiError` 429 | `rate-limited` | (heading: The CMS server is busy) The CMS server is handling too many requests right now. Try again shortly. |
| `ApiError` 403 | `refused` | (heading: The CMS can't check your session) The CMS server refused the session check. If this keeps happening, contact the CMS administrator. |
| other `ApiError` with a 4xx/5xx status | `server-error` | (heading: The CMS can't check your session) The CMS server ran into a problem on its side. |
| anything else (malformed answer) | `unexpected` | (heading: The CMS can't check your session) The CMS server sent an answer the CMS doesn't understand. |

The heading fits the reason (T013): "Can't reach the CMS server" only for no answer and 502/503/504. The body explains why it matters; the sentences don't repeat either
(T009). The detail line ("Details: …") is the error's own message, for example "HTTP 502 (request …)".

## R5. Upload busy state (FR-006)

MUI's `Button loading` disables the button, which would drop keyboard focus (spec 002/003 require `aria-disabled`
with kept focus). **Decision**: keep our `aria-disabled` button and add a `CircularProgress` start icon while busy, plus
a `role="status"` line "Uploading…". `CircularProgress` is already in the start-up Button chunk, so no size cost.

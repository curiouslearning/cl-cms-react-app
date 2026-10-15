# Implementation Plan: QA Follow-ups

**Branch**: `005-qa-followups` | **Date**: 2026-10-06 | **Spec**: [spec.md](./spec.md)

## Summary

Five small fixes from the first browser QA run, each behind its own failing test:

1. **D-1** (`features/auth`): the signed-out session state records why it ended: a deliberate sign-out, or an expiry
   (with the expired user's email). `RequireSession` remembers the page only when the session was not ended on
   purpose, and records whose it was; `RedirectIfSignedIn` uses it only for that person.
2. **D-2** (`shared/lib/format`, `shared/ui`): `fmtShortTime` formats in local time; a `LocalTime` element shows it
   with the full local date, time and zone as `title`. Jest pins `TZ=UTC` so specs don't depend on the machine; the
   format spec switches zones to prove local conversion.
3. **Request ids** (`shared/api/http/transport.ts`): append `(request <id>)` to every error answer that carries
   `X-Request-Id`. Spec 003's mapping row is updated.
4. **Outage screen** (`features/auth`): the `unavailable` state carries a reason kind and the technical detail;
   `ServerUnavailable` shows a plain sentence and the detail in caption text.
5. **Upload busy** (`features/upload`): a spinner in the in-flight button and a polite "Uploading…" status beside it.

## Technical Context

**Language/Version**: TypeScript (strict), React 19 · **Primary Dependencies**: unchanged (MUI 9, React Router 7)
**Testing**: Jest + RTL + user-event; HTTP client contract specs with `fakeFetch`
**Performance Goals**: initial JS stays ≤ 150 kB gzip (gate 5); the start-up files touched are `SessionProvider`,
`guards`, `ServerUnavailable` (a few hundred bytes)
**Constraints**: no new dependencies

## Constitution Check (v4.1.0)

| Principle | Status | Notes |
| --------- | ------ | ----- |
| I. Type safety | ✅ | Session state union extended; exhaustive switches kept |
| III. Colocated specs | ✅ | Tests beside each changed file |
| IV. Gates | ✅ | `npm run verify` incl. size |
| V. UI | ✅ | MUI only (`CircularProgress` is already in the start-up Button chunk) |
| VI. Accessibility | ✅ | Polite status for uploads; tooltip text also reachable as the cell's `title`; axe stays green |
| VII. Performance | ✅ | No new start-up imports beyond the auth files |
| IX. Dependencies | ✅ | None added |

## Project Structure

```text
src/features/auth/components/{SessionProvider,session-context,guards,ServerUnavailable}.tsx (+ specs)
src/features/auth/model/outage.ts (+ spec)          # reason kind from an error
src/shared/lib/format.ts (+ spec)
src/shared/ui/local-time.tsx (+ spec)
src/shared/api/http/transport.ts (+ contract specs)
src/features/upload/components/UploadCards.tsx (+ spec)
jest.config.js                                       # TZ=UTC
specs/003-http-client/contracts/http-mapping.md      # request-id rule
```

## Complexity Tracking

None.

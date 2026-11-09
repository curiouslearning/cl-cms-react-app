# Research: Language status (front end)

**Jira**: [CLT-122](https://curiouslearning.atlassian.net/browse/CLT-122). Decisions from the ticket/contract are cited
as "contract"; the rest were taken while reading the code.

## R1. Where the languages are read today

`api.languages.list()` is called by `CurrentLanguageProvider` (global picker, library, header), `ManifestEditorPage`
(manifest select; `LanguageChecklist` receives the manifest's `langCode` and content items, not a language list),
`ContentsTable` (filter select), `ContentFormPage` (language select) and `UploadPage` (language pack select).
`listWithCounts()` is used only by `LanguagesPage`. There is no separate language select in the words or graphemes
pages: spec 016 replaced them with the library, which uses the global picker. So "words, graphemes and app-contents
language selects" resolve to the global picker plus the app-contents selects. Decision: one hook,
`usePickableLanguages` (`src/shared/hooks/`), wrapping `api.languages.list({ status })` with the config's pickable states (R10); the provider
calls the same query. (Contract: "prefer one shared hook".)

## R2. API shape and decoding

The contract adds fields to every Language-returning endpoint. Decoders require `status`, `script`, `direction`,
`allowedTransitions` and `counts` (the API always sends them) but default missing `counts` members to 0 and unknown
`status` strings are a decode error (a typo is a bug worth surfacing, as for other enums in `dto.ts`). The existing
`list` / `listWithCounts` duplication (same URL) stays; both decode the richer shape.

## R3. Status filter is client-side on the Languages page

The Languages page loads everything once (`GET /api/languages`, no filter) and the chips only choose which rows show;
counts in the chips come from the same list. No request per chip.

## R4. Seed after create

`POST /api/languages` returns no body (the client returns void today), so the form calls
`seedFromTemplate(code)` right after. If it fails the language still exists: the form navigates to the list and the toast
explains. Retrying (orchestrator decision): the seed is idempotent and draft-only, so a "Seed from template" row action is shown for `draft` rows (T009) calling the same endpoint, no contract change; the post-create failure toast mentions it.

## R5. Row action labels (superseded by Addendum A2)

Originally a front-end label table keyed by (from, to). Now the labels, confirm text and state labels come from the served config; the paragraph below is kept for the reasoning on fallbacks.

Labels are keyed by the pair (from, to) because "Retire" appears for two sources and "Activate"/"Reactivate" differ by
source. The map is presentation only (label text), it never decides whether a transition is valid: buttons render for
the entries of `allowedTransitions`; a pair without a label falls back to "Change to <label>" so a future API
transition is still reachable and never silently dropped.

## R6. Direction

`dir="auto"` is set on all text inputs that edit language text, which makes the browser pick direction from the text.
No input derives `dir` from a language, so by the contract's last bullet there is nothing to change. Direction is saved
and shown (Languages table shows script; direction in the edit form only).

## R7. Accessibility choices

- Filter chips: MUI `ToggleButtonGroup exclusive` rendering buttons with `aria-pressed`, wrapped with
  `role="group"` and `aria-label="Filter by status"`; selection cannot be cleared to none (re-pressing the pressed one is a no-op).
- Status: `StatusChip` with the label text; tone from the existing six tones (draft neutral/amber, active green,
  retired grey), text always present.
- Retire confirm: the existing `useConfirm` dialog (MUI `Dialog`, focus trap and restore, Escape); T009 asserts focus
  moves in and returns.
- Row action buttons get `aria-label="<Label> <code>"` like Edit/Delete today.

## R10. State config and typed conflicts (Addendum A)

- `useStateMachine(path)` caches per API instance (a `WeakMap` keyed by the `CmsApi` object) so specs with fresh mocks do not share state, and in the app the cache lives for the session. A rejected load is evicted so Retry works. `GET <path>` goes through `CmsApi.stateMachines.get(path)`; the mock serves its config only for `/api/languages/_states` and 404s other paths.
- Pickers (`usePickableLanguages`, `CurrentLanguageProvider`) wait for the config to build `?status=`; while it loads they show their normal loading state, and if it fails they show the error with Retry.
- A transition missing from the config (should not happen) still shows a button, labelled by its target state's label, so it is not silently dropped.
- `INVALID_TRANSITION` is read from `ApiError.code`; the message is the API's.
- The seeded labels ("In setup" ...) remain in the mock config only.

## R8. Mock mirrors the API

`src/shared/api/mock/` gets the contract's state machine (a small table) and seeding so UI specs can drive them. It is a
test double of the server's behaviour and is the only place those pairs appear on the client (SC-003).

## R9. Contract vs code notes (for the orchestrator)

- Form today has Native name and Description plus "Add language" submit; contract names neither. Kept the fields
  (existing fields unchanged), renamed the submit (D1, D2).
- Table today has Lang code, Native name, Description columns; contract column list omits them. Followed the contract.
- `deleteBlockReason` disables Delete client-side when games exist, whereas the contract's DELETE 409 for library
  content is server-side. Both kept (D6).
- `LanguagesApi.create` returns `void` today; seeding does not need a body.

# Test Plan: Language version panel: wrong-language draft and choices

**Feature**: `specs/170-version-panel-fixes/` | **Branch**: `170-version-panel-fixes` | **Date**: 2026-12-28
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for review

## 1. Scope

- In: US1, the draft is always for the language checked; US2, a picker for each item that needs a choice.
- Out: a picker for a missing item, a partial version, storing the pairings, the API.

## 2. Test Approach

Jest with React Testing Library, user-event and `jest-axe`, on the in-memory mock, each rule once at its lowest layer:
`versions/LanguageVersionPanel.spec.tsx` (what the section shows and sends), `model/languageVersion.spec.ts` (rows and
kept choices), `http/apps.spec.ts` (the request), mock `languageVersion.spec.ts` (the API's rules for a choice). The page's
own part, opening the created draft or not, is in `ContentFormPage.spec.tsx`.

## 3. Traceability Matrix

"Panel" is `LanguageVersionPanel.spec.tsx`.

| Criterion | Spec file → test name |
| --------- | --------------------- |
| US1.1 | Panel → "drops %s that arrives after the language was switched, and checks the new one without waiting for it" (a result, a refusal); "drops the answer of a check whose name was changed, or whose language was left and picked again" |
| US1.2 | Panel → the first of the two above |
| US1.3 | Panel → "creates the draft when nothing is missing and hands it to the page" (the request); by construction: the create sends the request kept with the result |
| US1.4 | Panel → "keeps the language and the name as checked while the draft is being created"; the pickers in "shows what a create could not store and sends the choices already made with the next one" |
| US2.1 | Panel → "gives each item that needs a choice a picker with its candidates, and creates the draft with the choices"; `languageVersion.spec.ts` → "lists each distinct reference that needs a choice once with its places, every one however many" |
| US2.2 | Panel → the same picker case (some without a choice); "offers no "Create draft" while something is missing, whatever is chosen" |
| US2.3 | Panel → the same picker case; `apps.spec.ts` → "asks for a language version with POST …/language-version, sending only the fields given"; mock `languageVersion.spec.ts` → "takes a choice before the match, marked chosen with both texts, and refuses a wrong one with the document" |
| US2.4 | `languageVersion.spec.ts` → "keeps the choices whose item still needs one and whose chosen item is still offered"; Panel → "keeps the choices for a new check of the same language, and forgets them with the language" |
| US2.5 | Panel → the same case |
| FR-007 | Panel → axe in the picker case |
| FR-002, the pickers during a check (L5) | Panel → "disables the pickers, not the language, while the same language is checked again" |
| Edge: a refused create (L3) | Panel → "keeps the choices for the check after a refused create" |
| FR-007, repeated names (L1) | `languageVersion.spec.ts` → "names each item to choose for and its candidates, a repeated name with its position" |
| Edge: the editor left the page (M1) | `ContentFormPage.spec.tsx` → "says the draft was created, and opens nothing, once the editor has left the page" |

## 4. Edge Cases & Negative Tests

- A language left and picked again: the first answer is dropped (Panel, above). More than 50 items to choose for: all
  listed (`languageVersion.spec.ts`). A create that stores nothing: Panel → "shows what a create could not store …".
- Not tested: more than 1000 choices (the API's limit; its message shows like any refusal).

## 5. Manual & Exploratory Checklist (not run)

- [ ] On the mock: add the letter "C" to Hindi in the library, then on "FTM references preview" → "English – ready for
  3.0.0" at revision 2 check Hindi: "c" and its sound have a select each; choose, create, and see ", chosen" in the
  draft's pairings.
- [ ] With the network slowed, check Hindi and switch to Haitian Creole before the answer: nothing of Hindi shows.
- [ ] Keyboard only and a screen reader over the selects and "<c> of <n> chosen"; 360 px and 1,024 px widths.

## 6. Results

Fast mode: the gates of each task are in its commit body. The full run and the coverage are CI's `verify` on the pull
request.

## 7. Known Gaps & Risks

- Two candidate sounds whose phonemes differ by their slashes only are told apart by position ("1 of 2"), which does not say
  which is which: the API would have to return the key or the raw phoneme label (follow-up).
- The words and the place of the selects were not checked against the design canvas.

## 8. Sign-off

- [ ] Reviewer (independent review of the branch)
- [ ] Person reviewing the pull request

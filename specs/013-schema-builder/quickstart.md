# Quickstart: CMS Schema Builder (mock)

1. `npm run dev` (mock mode is the default; the dev server listens on <http://localhost:5712>, and in HTTP mode it
   forwards `/api` to the API on `http://localhost:5713`) and sign in as **admin**.
2. **Apps → Feed The Monster → Edit schema**: the tree shows the 2.1.0 definition (revision 1, active and latest); the
   server's depth warnings appear at `Puzzles`, `targetstones`, `foilstones` and the definitions they use
   (`NESTED_OBJECT_LISTS` is the stronger one). Add a field, move it with the arrow / indent buttons (keyboard works),
   change a field to required: the suggestion becomes a major version with the breaking change listed. The preview is
   the content form. Save: revision 2 is saved but **not active**.
3. **Versions** lists every revision with Active / Latest badges and content counts; open one to see its definition,
   warnings and compiled schemas, its readiness, and **Activate** it (or switch back to an older one). The activation
   history is under the list.
4. **Apps → FTM references preview**: 2.1.0 is active, 3.0.0 is the latest and not active. Activating 3.0.0 is
   blocked: one content has no 3.0.0 version. Open it, choose **Create version for 3.0.0**: the copy opens in the 3.0.0
   form with its issues (`StoneText`, `PromptText`, `PromptAudio` must be re-picked as references); fix and save.
   Activate 3.0.0 now: every content switches; Launch opens the 3.0.0 documents.
5. On a content page, the schema-version switcher shows its versions; the history lists every content version.
6. A content with outdated references lists them; **Re-resolve** creates a new content version and clears the flag.
7. In a 3.0.0 content: `StoneText` is a grapheme picker, `PromptText` grapheme-or-word, `PromptAudio` a sound picker
   (`c — /k/`), playable once the sound has a recording.
8. **Word Garden (legacy)** needs an import: its page explains why; the builder's **Import** loads a JSON Schema file
   (try `src/shared/api/mock/fixtures/ftm-content-schema.json`) or fetches it once from the app URL (any host except
   `*.invalid`, which fails). Its content shows "Edited by the previous release".
9. **Graphemes → c**: "Used in" lists each content version using it (with its schema version, active or not); Delete is
   refused with the count.

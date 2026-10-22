# Quickstart: CMS Schema Builder (mock)

1. `npm run dev` (mock mode is the default) and sign in as **admin**.
2. **Apps → FTM references preview**: the app has two versions (2.1.0 imported, 3.0.0 built). Its contents show a
   "Schema outdated" badge (pinned to 2.1.0) and a "References outdated" badge.
3. Open **Edit schema**: the tree shows the 3.0.0 definition; the server's depth warnings appear at `Puzzles`,
   `targetstones`, `foilstones` and the definitions they use (`NESTED_OBJECT_LISTS` is the stronger one). Add a field,
   move it with the arrow / indent buttons (keyboard works), change a field to required: the suggestion becomes a major
   version with the breaking change listed. The preview on the right is the content form. Save.
4. **Versions** lists every revision; open one to see its definition, warnings and compiled schemas.
5. **Word Garden (legacy)** needs an import: its page explains why; the builder's **Import** loads a JSON Schema file
   (try `src/shared/api/mock/fixtures/ftm-content-schema.json`) or fetches it once from the app URL (any host except
   `*.invalid`, which fails).
6. Open the **references outdated** content: the outdated references are listed; **Re-resolve** clears the flag.
7. Open a resolving content: `StoneText` is a grapheme picker, `PromptText` grapheme-or-word, `PromptAudio` a sound
   picker (`c — /k/`), playable once the sound has a recording.
8. **Graphemes → c**: "Used in" lists the contents; Delete is refused with the count.

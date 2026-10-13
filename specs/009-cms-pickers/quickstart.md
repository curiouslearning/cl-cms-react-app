# Quickstart: CMS Pickers in the Content Form

## Automated

```sh
npm test -- cmsSources cmsOptions CmsPickerWidget DocumentForm ContentFormPage dto lexicon
npm run verify
```

## Manual (mock mode, `npm run dev`)

Until the mock seed carries FTM schema 2.1.0 (follow-up task), the seeded Feed The Monster app has no annotations.
To try the pickers before then, edit the app as an admin and upload a schema file carrying `x-cms-source` (for example
`ftm-cms/content-schema.json` from a 2.1.0 build).

1. Sign in as an editor. Open **Graphemes** (English), open `a`, upload a recording for its sound; open **Words**,
   open `cat`, upload a recording. (The seed has no recordings.)
2. **Apps** → Feed The Monster → `English – starter levels`. Form tab → open Level 1 → Puzzle 1.
3. Stone text: type `c` → the list shows the graphemes containing "c"; choose one with the arrow keys and Enter.
   Type `zz` → "Not in CMS" shows under the field; Save still works.
4. Prompt text: open the list → two groups, Graphemes and Words.
5. Prompt recording: open the list → `a — a` under Grapheme sounds and `cat` under Words; click a play icon (plays,
   doesn't choose); choose one → the field holds `…/api/public/…/audio` and says which CMS recording it is; press
   **Play Prompt recording**.
6. Change **Content language** to another language → the lists change, values stay, hints update.
7. Sign in as a contributor and open the same content: plain read-only values.

# Hand-run checks of spec 025 (publish history and rollback)

**Run**: 2026-12-11, `vite` dev server on the mock (`VITE_API_MODE=mock`, port 5712), signed in as admin, in the
desktop app's browser pane (Chromium). Spec 025's list is in `specs/025-publish-history/test-plan.md` §5; that merged
folder is not edited, so the results are here and in TESTSPEC §34.

| Check (spec 025 §5) | Result | What was done |
| --- | --- | --- |
| Keyboard only: Publish | Pass | From the page heading, Tab reaches Publish first; Enter opens "Publish to app users?"; Tab, Tab, Enter publishes; the outcome "Published revision 5: 3 languages, 6 apps." is a `status`. |
| Keyboard only: "Roll back to this" | Pass | Shift+Tab reaches "Roll back to this: revision 1"; Enter opens the `alertdialog` "Roll back to revision 1?"; focus stays inside it (Tab cycles Cancel, Roll back); Escape closes it and focus returns to the button; confirming with the keyboard rolls back ("Rolled back to revision 1 as revision 4: 1 language, 1 app.", a `status`). |
| Keyboard only: the confirm dialogs | Pass | Both dialogs: the 2px focus ring on Cancel and on the confirm button; no stop outside the dialog while it is open. |
| Keyboard only: "Show more revisions" | Not run | The mock has 3 revisions (6 after the checks), under one page, so the button never shows. Its keyboard path (focus moves to the first loaded revision) stays covered by `RevisionHistory.spec.tsx`. |
| Visible focus on the page's stops | Pass | Every stop of 14 Tab presses (Publish, the times, Refresh preview, Roll back, Skip to content, the sections) is `:focus-visible` with a 2px solid outline. |
| Screen reader | Not run | No screen reader in this environment. Seen instead in the accessibility tree: the outcomes are `role="status"`, the confirm dialogs `role="alertdialog"` named by their heading, the buttons named "Roll back to this: revision N", the rollback banner `role="note"` "Rollback is live". |
| Contrast: amber rollback banner, dark | Pass | 8.14:1 (text `rgb(240,195,106)` on `rgb(58,45,14)`). |
| Contrast: amber rollback banner, light | Pass | 6.38:1. |
| Contrast: problems, dark / light | Pass | A failed revision's problem text 7.32:1 / 7.35:1; the "Failed" chip 7.78:1 / 6.24:1. A revision with stored warnings (amber lines) is not in the mock data, so those lines were not measured. |
| Layout at 360px | Pass | 360 × 740: no horizontal scroll (`scrollWidth` 360), no element of the page past the edge; history rows wrap; every button (Publish, Refresh preview, each Roll back) lies inside the viewport. |
| Against test's API | Not run | Needs the API's PR merged and deployed to test; this branch has no access to it. |

# Quickstart: Language pack upload requires the app icon

Run every command from the repository root (for this branch, the worktree
`/home/miguelc/curiouslearning/repo/.ai-workspace/cl-cms-react-app-clt238`).

## Automated

```sh
cd /home/miguelc/curiouslearning/repo/.ai-workspace/cl-cms-react-app-clt238 && npx jest src/features/upload src/shared/api src/app/App.spec.tsx src/app/a11y.spec.tsx
cd /home/miguelc/curiouslearning/repo/.ai-workspace/cl-cms-react-app-clt238 && npm run verify
```

## Manual (mock API, `npm run dev`)

1. Sign in, open **Upload**. The language pack card is titled "Upload language pack (ZIP + app icon)"; its icon field
   reads "App icon (PNG)" (no "(optional)"), with the hint "Needed for every new version. Without it, the app is
   hidden from learners." under it.
2. Pick an initialized engine with no core, a language, and a ZIP; leave the icon empty; press **Upload language
   pack**. Expect "Choose an app icon (PNG). Every new version needs one." Inventory has no new item.
3. Pick a PNG larger than 2 MB as the icon; press again. Expect "The app icon must be 2 MB or smaller." Nothing is
   uploaded.
4. Pick a small PNG; press again. Expect "Language pack uploaded (development)"; the new version shows its icon as its
   thumbnail in Inventory.

## Manual (real API, optional)

Against an API at or after `0e3f984`:

- With a valid icon, the upload succeeds and the icon shows in Inventory.
- AC5: rename a non-PNG file to `icon.png` (or pick "All files" in the picker) and upload it as the icon. Expect the
  server's "The icon is not a PNG image (request <id>)" in the error toast.

# Quickstart: Language pack upload requires the app icon

## Automated

```sh
cd "$CL_WORKSPACE/cl-cms-react-app" && npx jest src/features/upload src/shared/api/http/uploads.spec.ts src/app/App.spec.tsx
cd "$CL_WORKSPACE/cl-cms-react-app" && npm run verify
```

## Manual (mock API, `npm run dev`)

1. Sign in, open **Upload**. The language pack card's icon field reads "App icon PNG" (no "(optional)").
2. Pick an initialized engine with no core, a language, and a ZIP; leave the icon empty; press **Upload language
   pack**. Expect the error "Choose an app icon PNG". Inventory has no new item.
3. Add a PNG icon; press again. Expect "Language pack uploaded (development)"; the new item shows its icon in
   Inventory.

## Manual (real API, optional)

Against an API at or after `0e3f984`: with the icon, the upload succeeds. To see AC5, send a pack without an icon from
outside the form (for example `curl -F kind=lang …` with no `icon`): expect 400 and the message above. The form itself
can no longer send one.

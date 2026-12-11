# Quickstart: Activity library page

## Automated

```sh
npx jest src/shared/api/http/activityLibrary src/shared/api/mock/activityLibrary src/features/activity-library
npm run verify
```

## By hand (mock data)

1. `npm run dev` (mock mode), sign in as a contributor.
2. Menu "Games › Activity library": every engine shows with its kind and counts; Story Reader and Word Garden list
   books, Feed The Monster and Sight Words list languages.
3. Pick "Word Garden": settings, engine versions newest first, "No requirements list in use".
4. As an admin, save a list for Word Garden on `/inventory/requirements/word-garden/edit`; back on the page, pick
   Word Garden again: "Version 1, saved by an admin, <n> rules".
5. Pick a language under "The Fox": versions, the app (state, published or why not), the library check table.
6. Reload: the same node stays picked. No control on the page changes data.

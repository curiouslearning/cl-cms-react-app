# Quickstart: game asset requirements (spec 018)

1. Start the dev API (5713) and this app (5712) against it (`VITE_API_MODE=http`), or run the app on its mock API.
2. Sign in as **admin** and open **Content versions → Asset requirements** (`/inventory/requirements`).
3. Pick **Feed The Monster** and a language: the table shows each rule's needed, matching, passing and short counts;
   **Show N** lists the failing items. Change the header's language: the page follows.
4. Pick **Curious Reader** and a book: with no list in use, a note says so. `?book=nope` shows "nope (not uploaded)" and
   the API's "Unknown book" error.
5. **Edit game list**: change a number, **Run dry run**, then **Save as new version**; the versions page opens.
   **Activate** a version there after the confirmation.
6. **Upload content**: upload a core ZIP that carries `asset-requirements.json` at its root (the contract's section 7
   format); the card's note says what became of the file.

Run the feature's specs:

```sh
npx jest src/features/requirements src/features/upload src/shared/api
npm run verify
```

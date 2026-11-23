# Quickstart: Language assets page (React)

1. Start the API (spec 033's quickstart) and the web dev server on 5712 (`VITE_API_MODE=http`, the `/api` proxy to
   5713).
2. Sign in (mock admin), then go to **Content versions → Asset requirements → Language assets**, or open
   `http://localhost:5712/inventory/requirements/language-assets?language=en`.
3. With FTM English published locally: "Publish ships this language", 89 assets and about 526.5 KB, FTM's card
   (blocking; "Show 2 failing items: Letters with their sounds" names `q` and an old test letter), and the assets
   table. Pick Spanish: "Publish doesn't ship this language now".
4. Remove letter `a`'s recording in the Library (Edit, "Remove audio of a (a)") and reload: `a` is 0 B and FTM's check
   names it.

Without the API (`VITE_API_MODE=mock`), every language's set is empty.

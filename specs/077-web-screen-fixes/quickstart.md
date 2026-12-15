# Quickstart: Small web screen fixes

`npm run dev` (mock mode), sign in as admin.

1. **Retry**: in the console run `cmsMock.failNext('Boom')`, open Content versions: "Boom" and "Try again"; press it:
   the content versions show. Repeat for Upload content and Users.
2. **Start-up failure**: in DevTools block the request for the mock data layer chunk (`createMockApi-*.js`) and reload:
   "The CMS couldn't be loaded" with "Reload page".
3. **Unsaved edits**: Game library → an app → Edit schema; change a field; choose "Languages" in the sidebar: "Discard
   your changes?"; Cancel keeps the edit; press browser Back: the same question; Discard goes back.
4. **Language form**: Languages → a language → "Edit language": a page headed "Edit language — <code>"; Cancel returns
   to the language. Sign in as contributor and open `/languages/new`: only "Not authorized".
5. **Text**: MCP & developer tools names `/api/mcp`; the sidebar card and Users show "Admin", "User", "Contributor".
6. **Language list**: in the Network panel, move between pages: no new `/api/languages` request (HTTP mode).

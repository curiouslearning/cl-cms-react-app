# Research: Small web screen fixes

## R1. Start-up failure

- **Decision**: `main.tsx` handles a rejected `createApi()` by rendering `StartupFailure`, a router-free full-page
  message in `RouteErrorPage.tsx` with the same headings and texts as S3 ("The CMS couldn't be loaded", the download
  sentence for a chunk error, otherwise the error's message) and "Reload page".
- **Rationale**: the only thing that can fail before the first render is loading the data layer (a dynamic import).
  A failed dynamic import cannot be retried in place, so reload is the one useful action, as on S3.
- **Alternatives**: retry `createApi()` in place (rejected: the browser keeps the failed module); plain HTML in
  `index.html` (rejected: no way to run the reload button without script anyway, and the theme would differ).

## R2. Guarding Back without the data router

- **Decision**: while a page has unsaved edits, `useUnsavedChanges` pushes a copy of the current history entry marked
  `cmsUnsaved` (same URL, same router state, so React Router sees no change). Back pops to the original entry (same
  page, nothing re-mounts) and a `popstate` listener asks "Discard your changes?". Cancel pushes the marked entry
  again; Discard goes back once more. When the edits are saved, the marked entry is removed with `history.back()`
  (the router sees a same-URL pop). A sidebar link chosen from a marked entry replaces it, so history keeps no
  duplicate.
- **Rationale**: `useBlocker` needs the data router, which costs about 16.6 kB at start-up (spec 004, T039). This is the
  usual technique for declarative routers and needs no dependency.
- **Alternatives**: switch to `createBrowserRouter` (rejected: size budget and T039); intercept `popstate` after the
  router (rejected: the page has already unmounted).
- **Known limit**: pressing Back again while the question is open leaves (the browser does not wait for it). Recorded
  in the test plan's gaps.

## R3. Sidebar and drawer links

- **Decision**: `NavItemLink` asks the guard before following a link to another address; when the person discards, it
  navigates itself (replacing the marked entry). Same-address links are not asked about.
- **Rationale**: the sidebar and the drawer share `NavItemLink`, so one change covers both. The breadcrumb has no links.

## R4. Language form as its own page

- **Decision**: `languages/new` and `languages/:code/edit` become sibling routes under `RequireRole requires="editor"`.
  `LanguageForm` loads the list itself (`listWithCounts`, as the list does) and shows a `PageHeader`. The language page's
  "Edit language" link passes `state.from`; the form returns there, otherwise to `/languages`.
- **Rationale**: one page heading per page; "Edit language" no longer drops the person on the list.
- **Alternatives**: keep nesting and hide the list's heading for contributors (rejected: still two pages in one).

## R5. Language list refresh

- **Decision**: drop `pathname` from the provider's effect; add a `visibilitychange` listener that refreshes when the
  document becomes visible. The existing `refresh` after in-app changes and the retry stay.
- **Rationale**: one request per visit instead of one per page; changes made elsewhere still appear when the person
  returns to the tab.

## R6. Role names

- **Decision**: `roleLabel(role)` in `src/features/auth/model/permissions.ts`: `admin` → "Admin", `user` → "User",
  `contributor` → "Contributor" (the words the "Permission level" options start with).

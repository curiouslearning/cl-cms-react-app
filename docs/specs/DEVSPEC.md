# DEVSPEC — Curious Learning CMS (web)

**Status:** v0.59 (Git Issue #45) · **Last updated:** 2026-12-31
**Trace targets:** PRD v0.43 (R-01…R-66) · UISPEC v0.50 · TESTSPEC v0.61

This document is the source of truth for how the CMS web app (`cl-cms-react-app`, package `cl-cms-app`) behaves: its
start-up, routing, data client, client-side rules and storage, and how it is built and shipped. Screens, states and
wording are in `UISPEC.md`; checks are in `TESTSPEC.md`; requirement ids come from the product PRD
(`cl-cms-express-api/docs/specs/PRD.md`). Server rules (validation, permissions, error codes, publish logic) are
specified in the API repo's `docs/specs/DEVSPEC.md` and are only referred to here.

Written from reading the code at `4614e2f` (`main`); not checked by running the app, except where a section says so.
No section was checked by running the app.

---

## 1. Conventions in this document

- "Editor" means role `admin` or `user` (`canEdit` in `src/features/auth/model/permissions.ts`). "Admin" means role
  `admin`. "Staff" means any signed-in role, `contributor` included.
- Paths are relative to the repo root unless they start with an API route (`/api/...`).
- "Old model" means the publishing model of channels, manifests and delivery status (the API repo's PRD §6.9). "v2" means the
  revision-based publish model (the API repo's PRD §6.8). Section 26 maps every feature to one or the other.
- The CMS holds no learner data (R-43). The web app stores no learner data either: it shows and edits content,
  language assets and staff accounts.

## 2. Stack and versions

From `package.json` (ranges as written there) and `.specify/memory/constitution.md`.

| Concern | Choice |
|---|---|
| Language | TypeScript `~6.0.2`, strict (`tsc -b` over `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.test.json`) |
| UI | React `^19.2.8`, React DOM `^19.2.8` |
| Routing | `react-router` `^7.18.8`, library mode: `BrowserRouter` plus `useRoutes` (no data router) |
| Components and styling | MUI `@mui/material` and `@mui/icons-material` `^9.4.0`, Emotion `^11.14`; one theme in `src/app/theme.ts` |
| Fonts | `@fontsource/jost`, `@fontsource/fira-sans`, `@fontsource/jetbrains-mono` `5.3.1` (exact pins; OFL-1.1 fonts, no JavaScript), imported in `src/main.tsx` only |
| Forms from JSON Schema | `@rjsf/core`, `@rjsf/mui`, `@rjsf/utils`, `@rjsf/validator-ajv8` `^6.11.0`; `ajv` `^8.20.0` (draft 2020-12) |
| Google sign-in | `@firebase/app` `0.16.2`, `@firebase/auth` `1.13.6` (exact pins), loaded on demand only |
| Build and dev server | Vite `^8.3.8` (Rolldown), `@vitejs/plugin-react` `^6.1.1` |
| Tests | Jest `^30.5.2` with `babel-jest` (`babel.config.cjs`), jsdom, Testing Library, `user-event`, `jest-axe`; `overrides` holds the DOM's HTML parser `parse5` at `8.1.1` (jsdom asks for `^7.2.1`, which has no fixed release) |
| Lint | oxlint `^1.81.0` |
| Browser smoke check | `playwright-core` `^1.63.0` driving an installed Edge or Chrome (`scripts/smoke-prod.mjs`) |
| Node | `engines.node >=22.18`; CI and the Docker build stage use Node `22.23.3` |
| Serving | Caddy `2.11.7-alpine` in the web image (`Dockerfile`, `docker/web/Caddyfile`) |

There is no global state library and no data-fetching library (no query cache). Data loading uses the small
`useAsync` hook (section 9). Adding a library follows `AGENTS.md` §2; a change to the constitution's stack table needs
a constitution amendment.

## 3. Architecture

### 3.1 Folders

```
src/
  main.tsx               entry: calls boot() (app/boot.tsx) with the root element and the build's settings
  app/                   composition root: boot, App, routes, lazy page table, signed-in shell, theme, error pages, prefetch
  build/                 build-time helpers (chunkGraph.ts, prefetchManifest.ts) used by vite.config.ts and scripts
  features/<feature>/    components/ (pages, parts and their hooks), model/ (plain TS rules, no React), index.ts (the public API)
  shared/api/            CmsApi contract, errors, ApiProvider, session guard, http/ client, mock/ data layer
  shared/hooks/          useAsync, useStateMachine, usePickableLanguages, useLanguageNames
  shared/lib/            formatting, media checks, state-config helpers, text helpers, a manifest's purpose, state and author in words
  shared/ui/             thin MUI wrappers, layout pieces, toasts, confirmation dialogs
  test/                  Jest environment, setup, render helpers, fakes
```

Feature folders: `activity-library`, `apps`, `auth`, `current-language`, `graphemes`, `groups`, `home`, `inventory`, `languages`,
`library`, `manifests`, `preview`, `publish`, `requirements`, `review`, `review-assignments`, `tokens`, `ui-text`, `upload`, `users`, `words`.
`manifests` is the manifests of R-52 and R-53 (Git Issue #123); spec 044 had deleted the old model's folder of that
name.

### 3.2 Import rules

From the constitution (Principle II) and `AGENTS.md` §3:

- Code outside a feature imports it only through `src/features/<feature>/index.ts`. Deep imports into another feature
  are forbidden. **Enforced** by `src/app/architecture.spec.ts`, which scans every non-spec source file, including
  `import()` calls (also with a comment before the specifier).
- `shared/` must not import from `features/` or `app/`. **Enforced** by `architecture.spec.ts` (spec 076).
- `model/` holds domain logic in plain TypeScript: no `.tsx` file, no exported `use…` hook, and no import of `react`,
  `react-dom`, `react-router`, `@mui/*`, `shared/hooks` or the feature's own `components/`; from `shared/ui` it imports
  types only. **Enforced** by `architecture.spec.ts` (spec 076). Hooks live in `components/`: `library/components/useAudioPlayback.ts`,
  `library/components/useFormAction.ts`, `requirements/components/useScope.ts`.
- Pages reach data only through `useApi()`, so the mock and HTTP data layers are interchangeable.

Cross-feature imports present at this sha (all through index files): most features use `auth` (roles, current user);
`graphemes`, `languages`, `library`, `requirements` and `words` use `current-language`; `library` uses `graphemes`
and `words` (their forms); `inventory` and `languages` use `preview`.

### 3.3 Other structural tests

| Test file | What it enforces |
|---|---|
| `src/app/startup.spec.ts` | Walks the start-up import graph; fails on screen-specific MUI components in it. The Firebase SDK is imported only by `src/shared/api/firebase/sdk.ts`, and only through `import()` |
| `src/app/styling.spec.ts` | Styling uses MUI only; no former styling packages; no Tailwind plugin |
| `src/app/fonts.spec.ts` | Theme fonts are the design's stacks (Fira Sans text, Jost h1 to h3, JetBrains Mono `mono`, its ligatures off), loaded from the three `@fontsource` packages in `src/main.tsx`, which imports exactly the expected weights; no other source file names `@fontsource`; no file asks a font host or declares its own `@font-face` |
| `src/build/inlineAsset.spec.ts` | The build never inlines `.woff`/`.woff2` files and `vite.config.ts` uses that rule as `build.assetsInlineLimit` |
| `src/app/theme.spec.tsx` | Theme text and status colors meet WCAG AA contrast in light and dark (`primary.dark`, the secondary button and status labels on the page and the selected row included); the focus ring, field borders, the outline and the 0.7-dimmed busy button reach 3:1; the design's values; no `palette.sidebar`; the attribute colour-scheme selector |
| `src/app/gates.spec.ts` | `npm run verify` runs lint, typecheck, test with coverage, build, size in that order; the coverage floor is 80% on every measure; budget is 150 kB |
| `src/app/devServer.spec.ts` | Dev server on port 5712, `strictPort`; proxy to 5713 unless `CMS_API_PROXY_TARGET` |
| `src/app/workflows.spec.ts`, `src/app/webImage.spec.ts` | CI workflow shape and web image config (section 30) |
| `src/app/indexHtml.spec.ts` | `index.html` has a polite "Loading the CMS…" placeholder inside `#root`, styled inline for light and dark |
| `src/app/docs.spec.ts` | `AGENTS.md` and `README.md` name the theme tokens, fonts and shared building blocks |

### 3.4 Lazy loading and the bundle budget

- Start-up code is limited to: providers, the session check, the guards, and the error and server-unavailable
  screens. Everything else loads on demand: the signed-in shell (`src/app/layout/SignedInShell.tsx`), the sign-in
  page, `RequireRole`, every section (`src/app/pages/lazyPages.ts` through `src/app/pages/sectionLoaders.ts`), the
  confirmation dialog, the Publish page, the not-found page, the content editor
  (rjsf and Ajv), the mock data layer, the HTTP client and the Firebase SDK.
- Every lazy boundary has a `Suspense` loading state and sits inside an error boundary (section 28).
- Gate 5 (`npm run size` → `scripts/initial-js.mjs 150`) runs `vite build` and fails when initial JS (the entry chunk
  plus every chunk it imports statically) exceeds **150 kB gzip** as Vite reports it, or when the chunk graph is
  unsound: an import cycle between chunks, or a chunk statically importing a lazily loaded one
  (`src/build/chunkGraph.ts`). It also fails when a stylesheet carries a font file inlined as base64 (`data:font/`).
- Font files are never inlined (spec 112): `build.assetsInlineLimit` is `inlineAsset` (`src/build/inlineAsset.ts`),
  which refuses `.woff` and `.woff2` and leaves every other asset to Vite's 4 kB default. The start-up stylesheet keeps
  only the `@font-face` rules (about 1.7 kB gzip); a browser fetches a font file only when a page uses it.
- Manual chunk groups are set in `vite.config.ts` (`build.rolldownOptions.output.codeSplitting.groups`): `react`
  (React and its CommonJS helpers), `file-text` (`src/shared/lib/fileText.ts`), `reference-issues`
  (`src/features/apps/model/referenceIssues.ts`) and `list-icons` (four MUI icons shared by the schema builder and the
  rjsf editor).
- **Prefetch.** The build writes `dist/prefetch.json` (plugin `cms-prefetch-manifest` in `vite.config.ts`, from
  `src/build/prefetchManifest.ts`): for each prefetch key, the built files to hint. `src/app/prefetch.ts` reads it
  while the browser is idle (`requestIdleCallback` with a 5 s timeout, else `setTimeout` 1 s) and adds
  `<link rel="prefetch">` tags; it never calls `import()`. Keys: `confirm` plus every section path the role's
  navigation shows (`likelyNext`), requested once the signed-in shell mounts; `google-sign-in`, requested when the
  sign-in page offers Google sign-in. Nothing happens in development or tests (no built entry script).

## 4. Configuration

### 4.1 Build-time settings

Read by Vite when `npm run dev` starts or `npm run build` runs (`src/vite-env.d.ts`, `.env.example`,
`env.README.md`). Every `VITE_*` value is copied into the public bundle and must never hold a secret.

| Name | Read by | Meaning | Default |
|---|---|---|---|
| `VITE_API_MODE` | app (`apiMode` in `src/shared/api/createApi.ts`) | `http`: the real API. Any other value or unset: the in-browser mock | unset → `mock` |
| `VITE_API_BASE_URL` | app | Origin (and optional path) of the API in `http` mode; trailing slashes are stripped. Empty means same origin (`/api/...` on the app's own address). In mock mode it is still used to build launch and public audio addresses | empty |
| `CMS_API_PROXY_TARGET` | Vite dev and preview servers only (`vite.config.ts`), never bundled | Where `/api` and `/health` are proxied (`changeOrigin: true`) | `http://localhost:5713` |
| `BASE_URL` (Vite built-in) | `boot()` (`app/boot.tsx`), mock assets | The router `basename` (trailing slash removed). Set with `npm run build -- --base=/cms/` | `/` |
| `DEV` (Vite built-in) | `createApi` | Development server: exposes `window.cmsMock`, mock delay 250 ms, honours a switched mock provider | `true` only under `vite` dev |

### 4.2 Committed build modes

| File | Mode | Used by | Values |
|---|---|---|---|
| `.env.cms-test` | `cms-test` | `scripts/ci/build.sh test`; the web image's default `BUILD_MODE` | `VITE_API_MODE=http`, `VITE_API_BASE_URL=` (empty, same origin) |
| `.env.cms-prod` | `cms-prod` | `scripts/ci/build.sh prod` (checked in CI only; nothing deploys prod) | `VITE_API_MODE=http`, `VITE_API_BASE_URL=https://cms-api-next.curiouslearning.net` |

`scripts/ci/build.sh` (as documented in `env.README.md` §3): clears shell `VITE_*` variables, refuses a
`.env.cms-*.local` override, parses the mode file with Vite's parser, requires both keys, refuses `$` expansion, and
after building checks that the values baked into the entry script match the file. For prod it refuses any mode but
`http`, before and after building.

### 4.3 Runtime settings

None. The web image has no environment settings and no secrets. Which sign-in the app offers, and the Firebase web
settings (`apiKey`, `authDomain`, `projectId`, `tenantId`), come from the API's `GET /api/me` answer at run time
(section 10).

### 4.4 Local ports

Dev server `5712` (fails if busy, `strictPort`), standalone API `5713`, web image on host `5714` in the examples
(container port `8080`), `vite preview` default `4173`, `npm run smoke:prod` preview on `4179`.

## 5. Start-up sequence

1. `index.html` shows "Loading the CMS…" (`role="status"`) inside `#root`.
2. `src/main.tsx` calls `boot(document.getElementById('root'), import.meta.env)` (`src/app/boot.tsx`), which refuses
   a page without the root element and calls `createApi(env)`:
   - `http`: dynamically imports `src/shared/api/http/createHttpApi.ts` and creates the client with the base URL.
   - `mock`: dynamically imports `src/shared/api/mock/createMockApi.ts`; restores the mock role from
     `sessionStorage` (`cms.mock.role`), and in development only the mock sign-in provider (`cms.mock.provider`).
   - In development with the mock, `window.cmsMock` is set to the mock controls (section 27).
   - If the promise rejects (for example the data layer's chunk fails to download), `boot()` renders
     `StartupFailure` (`src/app/pages/RouteErrorPage.tsx`, with its own theme, `noSsr` as in `App`, and no router) in place of the
     placeholder: "The CMS couldn't be loaded", the reason, and "Reload page" (UISPEC S3). Its heading takes focus
     and it sets `document.title`.
3. Otherwise `boot()` renders `<App>` (`src/app/App.tsx`): `ThemeProvider` (with `noSsr`, so the stored light/dark
   choice is read on the first render) + `CssBaseline enableColorScheme`, then `ApiProvider`
   (wraps the API with the session guard, section 8.4), then `SessionProvider`, then `BrowserRouter` with
   `AppRoutes` (`useRoutes(createRoutes())`).
4. `SessionProvider` (`src/features/auth/components/SessionProvider.tsx`) starts in `loading` and calls
   `api.session.getSession()` (`GET /api/me`). It validates the answer shape with `readSessionInfo`
   (`src/features/auth/model/sessionInfo.ts`):
   - valid answer with a user → `signed-in` (role normalised; unknown roles become `contributor`);
   - valid answer with `user: null` → `signed-out`;
   - `SessionExpiredError` (401) → `signed-out`;
   - a malformed answer, no answer, or any other error → `unavailable` with a reason (`outageOf` in
     `src/features/auth/model/outage.ts`: `no-answer` for a network failure, `not-responding` for 502/503/504,
     `rate-limited` for 429, `refused` for 403, `server-error` for any other 4xx or 5xx, `unexpected` otherwise).
     `retry()` checks again; a retry already running is ignored.
5. Routing guards (section 7):
   - `RequireSession`: `loading` → page loading state; `unavailable` → `ServerUnavailable`; `signed-out` → redirect
     to `/sign-in` (replace). Unless the person signed out on purpose, the redirect carries
     `state.from` (path and search) and `state.for` (the email whose session expired, or `null`).
   - `RedirectIfSignedIn` (on `/sign-in`): signed-in → go to `state.from` unless `state.for` names another email, else
     `/`; `unavailable` → `ServerUnavailable`.
6. Once signed in, the lazy `SignedInShell` mounts: `ToastProvider`, `ConfirmProvider`, `CurrentLanguageProvider`
   (section 11), then `AppLayout` with the side navigation, top bar and the section outlet. It schedules the idle prefetch (section 3.4).
7. `/` shows Home (section 7.3); it no longer redirects to `/languages` (Git Issue #111).

### 5.1 Session changes after start-up

- **Sign-in** calls `accept(info)`: marks a new session generation (section 8.4) and sets `signed-in`.
- **Sign-out** (`AppLayout`, one request at a time): `api.session.signOut()`, new generation, `signed-out` with
  `endedOnPurpose: true`, so the next sign-in starts on `/`. A failure other than a 401 shows an error toast and the
  person stays signed in.
- **Expiry**: any API call made in the current generation that fails with 401 ends the session once
  (`signed-out`, `expired: true`, remembering the email). Later 401s do not overwrite it, and 401s from requests made
  before the latest sign-in or sign-out are ignored.

## 6. Client-side stored data

The app sets no cookies and never reads one. The session is the API's httpOnly cookie (`cl_cms_session`, named in
`env.README.md`), sent by the browser.

| Store | Key | Shape | Written by | Lifetime |
|---|---|---|---|---|
| `localStorage` | `cms.language` | a language code string, e.g. `en` | `browserLanguageStore` in `src/features/current-language/model/currentLanguage.ts` when the header picker changes | until cleared |
| `sessionStorage` | `cms.mock.role` | `admin` \| `user` \| `contributor` | `mockSessionStore` in `src/shared/api/createApi.ts` (mock mode only); removed on mock sign-out | browser tab |
| `sessionStorage` | `cms.mock.provider` | `mock` \| `firebase` | `mockProviderStore` (mock mode; read only by the dev server) | browser tab |

Every storage access is wrapped in `try`; when storage is blocked the value is simply not remembered.

In-memory caches (lost on reload; none persisted):

| Cache | Where | Key | Invalidation |
|---|---|---|---|
| State machine configs | `loadStateMachine` in `src/shared/hooks/useStateMachine.ts` | API instance + path (e.g. `/api/languages/_states`) | A failed load is dropped; otherwise kept for the session |
| Language names (all languages, retired included) | `loadLanguageNames` in `src/shared/hooks/useLanguageNames.ts` | API instance | `forgetLanguageNames` on every language refresh; a failed load is dropped |
| Upload idempotency keys | `httpUploads` in `src/shared/api/http/uploads.ts` | per `File` object and per fingerprint (kind, fields, icon identity) | Section 16 |
| Firebase auth | `src/shared/api/firebase/firebaseGoogleSignIn.ts` | in-memory persistence only | Ended on sign-out and after a failed exchange |

There is no query cache. Each page loads its own data with `useAsync` (section 9).

## 7. Route table

Routes are declared in `src/app/routes.tsx` and rendered by `useRoutes` inside `BrowserRouter`
(`basename = BASE_URL`). Everything sits under a page-level `RouteErrorBoundary`. Section routes sit inside
`RequireSession` → lazy `SignedInShell` → a section-level `RouteErrorBoundary` → `RequireAudience` (Git Issue #61):
`audience="reviewer"` around `/review`, `audience="staff"` around every other route; each sends the other audience to its
own start (`/review` or `/`). "All" means any staff role.
`RequireRole` shows "Not authorized" in place of the page when the role falls short; it never renders the child.

| Path | Component (feature) | Guard |
|---|---|---|
| `/sign-in` | `SignInPage` (auth) | `RedirectIfSignedIn` |
| `/` | `HomePage` (home), section 7.3 | All |
| `/languages` | `LanguagesPage` (languages) | All |
| `/languages/new` | `LanguageForm`, a page of its own | editor |
| `/languages/:code/edit` | `LanguageForm`, a page of its own | editor |
| `/languages/:code` | `LanguagePage` (`?tab=details` for Details) | All |
| `/graphemes`, `/graphemes/new` | redirect to `/library?tab=letters` (replace) | session |
| `/graphemes/:id` | `LibraryRedirect` → `/library?tab=letters&asset=:id` (replace) | session |
| `/words`, `/words/new` | redirect to `/library?tab=words` (replace) | session |
| `/words/:id` | `LibraryRedirect` → `/library?tab=words&asset=:id` (replace) | session |
| `/library` | `LibraryPage` (library) | All |
| `/library/worklist` | `WorklistPage` (worklist; `?type=&neededBy=&page=`), linked from the library, not in the menu | All |
| `/library/snapshots/:id` | `SnapshotPage` (library), section 13; linked from `/inventory/versions/:id`, not in the menu | All |
| `/ui-text` | `UiTextPage` (ui-text; `?tab=audit`, `?show=`) | All |
| `/review-assignments` | `AssignmentsPage` (review-assignments; `?assigned=everyone&state=&language=&page=`), section 13.3 | All, with `canUseReviewAssignments`; else not found |
| `/review-assignments/:id` | `AssignmentPage` (review-assignments), section 13.3 | As the row above (changes for editors, answers for the reviewer) |
| `/inventory` | `InventoryPage` (inventory) | All |
| `/inventory/versions/:id` | `VersionPage` (inventory), section 17; linked from `/inventory`, not in the menu | All |
| `/activity-library` | `ActivityLibraryPage` (activity-library; `?engine=`, `&book=`, `&language=`) | All |
| `/inventory/requirements` | `RequirementsRedirect` (replace): the Asset requirements page is retired (Git Issue #75). With `engine`, → `/activity-library` keeping `engine`, `book`, `language` (so a language lands on its check); with `language` and no `engine`, → `/inventory/requirements/language-assets?language=` | session |
| `/inventory/requirements/language-assets` | `LanguageAssetsPage` (requirements) | All |
| `/inventory/requirements/:engine/versions` | `RequirementVersionsPage` (`?book=`) | All |
| `/inventory/requirements/:engine/edit` | `RequirementsBuilderPage` (`?book=`, `?from=`) | admin |
| `/manifests` | `ManifestsPage` (manifests), section 7.4 | All |
| `/manifests/:id` | `ManifestsPage` (manifests; a child of `/manifests`, the selected manifest `ManifestPage` beside the list), section 7.4 | All (changes for editors only) |
| `/groups` | `GroupsPage` (groups), section 7.6 | All |
| `/groups/:id` | `GroupsPage` (groups; the group `GroupPage` beside the list), section 7.6 | All (changes for editors only) |
| `/upload` | `UploadPage` (upload) | All |
| `/publish` | `PublishPage` (publish) | All |
| `/apps` | `AppListPage` (apps) | All |
| `/apps/new` | `AppFormPage` | admin |
| `/apps/:id/edit` | `AppFormPage` | admin |
| `/apps/:id/schema` | `SchemaBuilderPage` (`?from=`, import dialog flag) | admin |
| `/apps/:id` | `AppDetailPage` (`?lang=` filters contents) | All |
| `/apps/:id/schema/versions` | `SchemaVersionsPage` | All |
| `/apps/:id/schema/versions/:revision` | `SchemaVersionPage` | All |
| `/apps/:id/contents/new` | `ContentFormPage` (`?lang=`) | editor |
| `/apps/:id/contents/:contentId` | `ContentFormPage` (`?schemaRevision=`) | All (read-only for contributors) |
| `/tokens` | `TokensPage` (tokens) | All |
| `/users` | `UsersPage` (users) | admin |
| `/audit-log` | `AuditLogPage` (audit-log; `?person=&record=&from=&to=&page=&entry=`) | admin |
| `/review` | `ReviewPage` (review), section 7.5 | reviewers only |
| `*` (inside the shell) | `NotFoundPage` | session |

### 7.1 Navigation model

`NAV_ITEMS` and `NAV_GROUPS` in `src/features/auth/model/permissions.ts` drive the sidebar, the breadcrumb
(`src/app/layout/breadcrumbs.ts`) and page headings. Groups and items, in order:

| Group | Items (path) | Visible to |
|---|---|---|
| Home (no label shown: `labelled: false`) | Home (`/`) | All |
| Language library | Languages (`/languages`), Library (`/library`), UI text (`/ui-text`), Review assignments (`/review-assignments`) | All; Review assignments only with `canUseReviewAssignments` (section 10) |
| Games | Activity library (`/activity-library`), Game library (`/apps`), Content versions (`/inventory`), Upload content (`/upload`) | All |
| Release | Manifests (`/manifests`), Groups (`/groups`), Publish (`/publish`) | All |
| Advanced (collapsible; opens when the current page is inside it) | MCP & developer tools (`/tokens`), Users (`/users`), Audit log (`/audit-log`) | Users and Audit log: admin only |

A group with no visible item is dropped. `navItemsFor` takes the signed-in person and gives a reviewer no item. An item's
`permission` names the session permission without which the section does not exist (`hasSection`): no menu item, no
prefetch, and the breadcrumb of an unknown path (Git Issue #62). The sidebar shows the Home group's one link above
the groups with no label; the link is current only at `/` (`NavLink` `end`). The breadcrumb picks the item whose path
is the longest whole-segment prefix of the current path; `/` is the single crumb "Home" (its group has no label);
an unknown path shows only "Not found". Below the `md` breakpoint
the sidebar becomes a modal drawer that closes on every route change and when the window widens.

### 7.2 Colour scheme (spec 112)

The theme's two schemes are CSS variables switched by the `data-mui-color-scheme` attribute on `<html>`
(`colorSchemeSelector: 'data-mui-color-scheme'`). MUI's `useColorScheme()` holds the mode: `system` (the default),
`light` or `dark`, kept in `localStorage` under `mui-mode` (MUI's default key). With `system`, MUI sets the attribute
from `prefers-color-scheme` and follows its changes. `ColorSchemeSelect` (`src/app/layout/ColorSchemeSelect.tsx`, in
the top bar) shows and sets the mode; an unknown stored value is shown as, and written back as, `system`. When storage
refuses to write, MUI ignores the error and the mode still changes for the visit. The boot placeholder in `index.html`
has its own `prefers-color-scheme` rule, since no script has run yet. No inline script is needed: the attribute is set
in a layout effect on the first render, before the first paint.

### 7.3 Home page (R-51)

`src/features/home`, at `/`, every role, read only (Git Issue #111). A lazy section like the others
(`lazyPages.ts`, `sectionLoaders.ts`, prefetch key `/`).

- One read, `home.summary()` (`GET /api/home/summary`, API DEVSPEC section 38), through `useAsync`: the loading
  state, then the reason with "Try again: load the home page" on failure.
- The page's words come from `model/homeWords.ts` (pure): `countCards`, `attentionItems` (with `problemWords` for an
  app's problems), `publishWords`, `readinessRows` and `checksCell`. Home keeps its own words for app problems and
  language status rather than importing the languages or publish features' internals.
- With no languages at all (the three status counts are zero), one line pointing to Languages replaces the parts;
  the header's links "Upload content" and "Go to Publish" stay. Nothing on the page changes data.
- The links: the counts open `/languages`, `/library`, `/ui-text?tab=audit` and `/publish`; an app that can't be
  published opens `/languages/<code>`; a short or failed check opens
  `/inventory/requirements/language-assets?language=<code>`; a UI text gap opens `/ui-text?tab=audit`; the publish
  item and "See the preview" open `/publish`; a readiness row's name opens `/languages/<code>`. Each item's link
  has an `aria-label` that starts with its visible text and names its item; when two apps of one language share a
  title, the name also gives the app id. Each count's link is described (`aria-describedby`) by its number and note.
- The waiting-publish item is left out while a publish is running (`publish.running`); the Publish card says so.
- The readiness table's Language cell is its row header (`TableCell rowHeader`: `th scope="row"`).
- Failed parts are said in words, never left blank: a row whose `library` is null, `failed` containing `checks`,
  `uiText` null (English is the source language; another language is not in the audit), zero totals, the preview
  unavailable (`pending` null, with `pendingError`'s message), nothing live (`live` null), and a live revision
  without its time or summary. An item's language that the rows don't list shows its code. Percentages round down (`Math.floor(part * 100 / total)`, multiplied first so that 29 of 100 is 29%).
- The readiness bars repeat the percentage beside them, so they are hidden from assistive technology
  (`aria-hidden`); they use `info.main` on `rowDivider`.

### 7.4 Manifests (R-52, R-53)

`src/features/manifests`, at `/manifests` and `/manifests/:id`, every role; changes for editors only (`canEdit`), and
contributors see "Contributors have read-only access to manifests." (Git Issues #123 and #116). One lazy section,
`ManifestsPage`, the parent route of both addresses (`routes.tsx`: children `{ index: true, element: null }` and
`{ path: ':id', element: null }`; the page reads the id with `useMatch('/manifests/:id')` and renders the selected
manifest itself, so choosing another one keeps the list mounted and unread). `lazyPages.ts`, `sectionLoaders.ts`
`loadManifests`, prefetch key `/manifests`. The API side is its DEVSPEC section 39.

- **Two panels** (`ManifestsPage`, `ManifestList`, `panel.ts`): a grid of 1fr / 3fr, one column below `lg` (1200px,
  as `ListDetailLayout`) with the other panel `display: none` (the list at `/manifests`, the manifest at
  `/manifests/:id`); the page reads the breakpoint with `useMediaQuery(theme.breakpoints.down('lg'), { noSsr: true })`,
  so without media queries (jsdom) it renders both. The manifest panel's own grid has one `minmax(0, 1fr)` column, so
  no child is wider than the panel; the games table is `Table` with `label="Games table"` and scrolls in it. The list is `gameManifests.list()` through `useAsync`, grouped by `model/manifestList.ts` (language
  manifests, then the others, each in the API's order) in a `nav` "Manifests list" of `NavLink`s (name, "<language> ·
  <purpose>"; `aria-current` on the selected one). Loading, "Couldn't load the manifests" with "Try again", and an
  empty state pointing to Languages; at `/manifests` the right panel says to choose one. The list is read again after
  each write (`onListChanged`).
- **New manifest** (`ManifestDialogs.tsx` `NewManifestDialog`, editors): purposes `study`, `pilot`, `other`; languages
  from `languages.list({ status: ['draft', 'active'] })`; `gameManifests.create`; then the list is read again and the
  page navigates to the new manifest. A refusal stays in the dialog.
- **One manifest** (`ManifestPage`, `ManifestGames`): `gameManifests.get(id)` (sends `include=checks`), in a `section`
  named by its h2 (the name) with the purpose chip and "<language> (<code>) · Version <n> · changed <time> by <who>".
  A note says whether the next Publish ships it (only a language manifest is published). Games in position order:
  each part's pin ("not ready" while its pack is not stored, "Nothing pinned" when the pin is gone), "Newer version
  available: v<n>" from the API's `newerAvailable`, Ships / Off / Has problems with each problem in words
  (`model/manifestWords.ts`; an unknown code is named, a gone pin is `pinned-version-missing`), and the asset check
  chip. A notice counts the games whose check is `blocking` or `check-failed` and links to
  `/inventory/requirements/language-assets?language=<code>`. A 404 says the manifest doesn't exist, with no retry.
- **States** (Git Issue #122, R-55; `model/manifestStates.ts`): a `StatusChip` with the state's word in the list row
  and the header (Development grey, QA amber, Production green). Editors get "Promote to QA" (Development) or "Move
  back to Development" (QA), through `useConfirm` (`promoteConfirm`, `moveBackConfirm`), calling
  `gameManifests.promote` / `demote` with the shown version through the same `write()`; the answer has no per-game checks,
  so on success the page reads the manifest (and the list) again instead of showing it, and focus goes to the other
  button (`data-state-action`, focused by an effect on the manifest read). Refusals go to `write()`'s
  `refused` hook and show in a `Notice` with role `alert` (`stateRefusal`: the cross-check's `details.games` by title,
  `NOTHING_TO_PROMOTE`, any other reason), cleared by the next change. `MANIFEST_NOT_IN_DEVELOPMENT`,
  `MANIFEST_NOT_IN_QA` and `MANIFEST_IN_QA` read the manifest again like `MANIFEST_CHANGED`. A manifest in QA renders
  no change control (`changeable = canEdit && state !== 'qa'`) and tells editors why (`QA_LOCKED`); a language
  manifest's note says what the next Publish does in its state (`publishNote`). No QA file link.
- **Language library assets delivered** (`LanguageAssetsCard`, `model/deliveredAssets.ts`):
  `requirements.languageAssets(langCode)`, read again at each new `version` of the manifest; counts of the asset set
  by type; the short rules of the checks whose `appId` is one of this manifest's switched-on games; the numbers of its
  games the answer checks and does not check (switched off, or not among the games the language ships). The asset set
  is per language (what its games that ship need and its live content points at), so the card says so. No item and no
  app checked: only "<language> has no asset set yet.". A failure has its own "Try again".
- **Writes** (editors): a version select per part (`PinSelect`) lists the part's uploaded versions, newest first
  (`model/pinVersions.ts`: from `content.inventory()`, same kind and engine, same book, and the manifest's
  language for a language pack); choosing one confirms ("Move the pin of <game>?") and calls `pin`. "Add a game"
  lists the API's `available` and calls `addEntry`; "Remove" confirms (destructive) and calls `removeEntry`. Per game,
  "Switch on/off" calls `changeEntry` with `enabled`, "Rename" (`GameTitleDialog`) with `title` (null for the
  default), "Move up/down" calls `order` with the whole order (focus is put back on the moved game's button after the
  answer renders, found by its `data-app-key` and `data-move`). In the header, "Edit name and description" (`DetailsDialog`) calls `update`, and "Delete manifest"
  (not for a language manifest) confirms (destructive), calls `remove`, then `ManifestsPage` reads the list again and,
  when that manifest is still the one shown, navigates to `/manifests` and focuses the list's `nav` (`tabIndex=-1`). Every write
  sends the shown `version` as `expectedVersion`, shows the manifest it answers and a toast; one write runs at a time.
  409 `MANIFEST_CHANGED` says someone else changed the manifest and reads it and the list again, as does a 404 (the
  manifest or the game is gone; a gone manifest then shows "doesn't exist"); any other refusal shows "Couldn't
  <action>: <reason>", in a toast or, for `DetailsDialog` and `GameTitleDialog`, in the dialog, which stays open with
  what was typed (the write answers done, refused with its reason, or read again; only done or read again closes it). When the versions can't be read the pins stay as text, with "Try again".
- Not built: QA file links (#122, where they live is still to settle), "not native
  reviewed" (#40), the worklist (#41), preview on a device, who a published manifest reaches (#65, slice 2). Not given by the API: a
  per-manifest asset set, UI audio and UI text counts, a download size for a new device. Home's cross-check row (R-51)
  is not built.

### 7.5 Review (R-59)

`src/features/review`, at `/review`, reviewers only, read only (Git Issue #61, `specs/061-reviewer-roles`). Lazy
(`loadReview`), with no prefetch key: it is a reviewer's first and only page.

- `SignedInShell` renders `ReviewerLayout` for a reviewer (`isReviewer`, `src/shared/api/types.ts`) inside the toasts
  only: no `CurrentLanguageProvider`, language picker, confirmations or prefetch, since the API answers a reviewer 403 on
  the staff endpoints. `useSignOut` (`src/app/layout/`) is the sign-out both layouts use.
- `ReviewPage` reads `review.languages()`, then `ReviewAssets` (asset reviewer; pages of 50, the list keyed by language
  and kind so each starts at its first page; an offset past a total that has shrunk goes back to the last page) or
  `ReviewGames` (game reviewer; the API sends the live revision's games only). Media addresses come absolute from the API.
- These checks only choose what to show; the API refuses a reviewer everything else, and staff the review reads (API
  DEVSPEC section 41).

### 7.6 Groups (R-64)

`src/features/groups`, at `/groups` and `/groups/:id`, every role; changes for editors only (`canEdit`). Git Issue #65,
slice 1: nothing it changes reaches a phone, and `GroupsPage` shows a note saying so in every state. The API side is its
DEVSPEC section 43.

- One lazy section, two panels and one route pattern as section 7.4 (`loadGroups`, prefetch key `/groups`, `useMatch`,
  one panel below `lg`). Both pages take `purposeLabel`, `stateLabel` and `personText` from `shared/lib/manifestLabels.ts`
  and `panelSx` from `shared/ui/panel.ts`, so they say the same. Taken from `features/manifests`, they would make this
  page's chunk import the Manifests page's lazy chunk, which `npm run size` refuses (section 3).
- `GroupPage` runs one write at a time (`write`), each with the version shown. 409 `GROUP_CHANGED` and any 404 read the group and the
  list again; every refusal goes to the open dialog, which keeps what was typed, or to a toast. That second read sets the data itself and does not use `useAsync`'s `reload`, whose error would take the group's
  place and the dialog with it: when it fails, the group on screen stays. `EditGroupDialog` and `GiveManifestDialog` save
  through it; `NewGroupDialog` creates by itself, as no group is shown yet.
- `model/groupCode.ts` checks a code before it is sent (the API's rule); `model/groupWords.ts` holds the search, what the
  number of languages means and `givableManifests` (no language manifest, none already listed).
- A group just made takes the focus on its heading once it is loaded (`takeFocus`, true once); one chosen from the list does not.
- After "Take away", a close or a reopen, the button used is gone and focus moves to the one that takes its place.
- `features/manifests/model/listingGroups.ts` reads the groups of a refused manifest delete (409 `MANIFEST_IN_GROUPS`,
  `details.groups`), which the manifest's panel shows as links.
- The mock (`mock/groups.ts`) keeps the API's rules in memory: codes unique among closed groups too, the version checked
  first, a closed group refusing only what would change it (200 when nothing would, 404 for a manifest it does not list),
  400 for an id that is not a UUID, one manifest per language. The seed has an open and a closed group, neither with a manifest, as it has
  language manifests only.

## 8. API client

### 8.1 The `CmsApi` contract

`src/shared/api/CmsApi.ts` defines one interface with 28 namespaces: `session`, `languages`, `stateMachines`,
`content`, `slugs`, `uploads`, `tokens`, `users`, `graphemes`, `phonemes`, `words`, `syllables`, `sentences`,
`uiTexts`, `library`, `apps`, `schemas`, `appContents`, `requirements`, `revisions`, `languageApps`,
`activityLibrary`, `home`, `gameManifests`, `groups`, `auditLog`, `review`, `reviewAssignments`. The old model's `manifests` and `publish` namespaces were removed by spec 044.
Two implementations exist: `src/shared/api/http/createHttpApi.ts` (the real API) and
`src/shared/api/mock/createMockApi.ts` (in-browser). The HTTP client follows the API's `docs/openapi.yaml` as mapped
in `specs/003-http-client/contracts/http-mapping.md` and later specs' contracts; it names contract v0.4.0. The
fixtures its specs use (`src/test/contractFixtures.ts`) are checked against a committed snapshot of that contract's
component schemas (`src/test/contract/openapi-schemas.json`), which `scripts/contract/refresh-schemas.mjs --api <path>`
rewrites from an API checkout (spec 076; refreshed for Git Issue #111 from the API at `f158e78`, which adds `HomeSummary` and
`HomeLanguageReadiness` to contract v0.4.0; its `Error` enum lists every code the API sends, so no fixture's code is
set aside; refreshed again for Git Issue #123 from the API at `820e29a`, which adds the game manifest schemas, and for
Git Issue #122 from the API's pull request #156 at `23677c4`, not yet on its `develop`, which adds `GameManifestState`,
`state` on manifests and the drop reason `manifest-in-development`: the two parts are released together; refreshed for
Git Issue #172 from the API's branch `172-release-cleanup` at `72cbfde9`, with the audit log's change entries and the
descriptions that YAML cut at a comma made whole; and for Git Issue #61 from the API's branch at `beb35397` (after #171), which adds
the review schemas, the two roles, `reviewLanguages`, `expectedRole`, `expectedReviewLanguages` and the session's `canAddReviewers`;
for Git Issue #178 from the API's `develop` at `2c41ff5a` (contract last changed at `1731d814`), which adds `AccessChange`,
`UserAccess` and `AuditChange.access`; and for Git Issue #41 from the API's
branch `41-recording-worklist` with `develop` merged in, at `71ddfb97`, which adds the worklist's schemas;
and for Git Issue #65 from the API's branch `65-group-access-slice1` at `183fe800`, which adds the group schemas and the
audit log's kind `group`; and for Git Issue #62 from the API's branch `62-review-assignments` at `2f781370`, which adds the
review assignments' schemas and the kind `review-assignment`; then from its branch `62-review-assignments-gate` at
`b300bdbc`, which adds the session's `canUseReviewAssignments`, and from `62-review-assignments-slice2` at `a3e71494`, which
adds an assigned item's and its recordings' `changedSince`; and for Git Issue #58 from the API's branch `58-build-provenance`
at `8995890f`, with `develop` merged, which adds `ContentItemProvenance`). Its
`GameManifestEntry` problem items declare only `code`, so the fixture carries no `pinned-version-missing` problem
(whose `kind` and `itemId` the API sends); the HTTP client's own spec reads one. The check derives its list from the fixture module's exports through a name-to-schema map,
fails on an export the map does not name, and refuses properties a schema does not declare.

### 8.2 Transport rules (`src/shared/api/http/transport.ts`)

| Rule | Behaviour |
|---|---|
| URL | `${baseUrl}${path}${?query}`; `baseUrl` is `VITE_API_BASE_URL` without trailing slashes, `''` for same origin. Path segments are `encodeURIComponent`-ed by each namespace |
| Credentials | Every call uses `credentials: 'include'` (the session cookie). Exception: the preview entry check uses `credentials: 'omit'` (section 18) |
| Headers | `Accept: application/json` always; `Content-Type: application/json` when a JSON body is sent; multipart bodies let the browser set the boundary; uploads add `Idempotency-Key` |
| CSRF | No CSRF token or custom header is sent. The client relies on the API's cookie settings (`SameSite=Lax`, per `env.README.md`) and same-origin deployment; see the API DEVSPEC for the server side |
| Retries | None. No call is retried automatically. Retry is always a person's action (Retry buttons, `reload()`) |
| Timeouts | None set by the client |
| Decoding | Answers are parsed as JSON and checked by hand-written decoders (`src/shared/api/http/decode.ts`, `dto.ts`, `libraryDto.ts`, `schemaDto.ts`). A non-JSON body or a shape mismatch becomes `ApiError("The CMS server sent an unexpected answer (<detail>).")` |
| 204 | `send()` ignores the body; `requestOrEmpty()` returns `null` for 204 |
| Text | `text()` returns the body as sent, not decoded (a language's UI text file, saved byte for byte) |

### 8.3 Error mapping (`src/shared/api/errors.ts`, `transport.ts`)

| Situation | Error | Notes |
|---|---|---|
| `fetch` throws (no connection, DNS, CORS, abort) | `NetworkError` (status `null`) | "Can't reach the CMS server. Check your connection and try again." |
| HTTP 401 | `SessionExpiredError` | Handled centrally (section 8.4). Exception: `GET /api/me` answering 401 is read as "nobody signed in" |
| Any other non-2xx | `ApiError` | `message` from the envelope `{ error: { code, message, details } }`, else `"Too many requests."` (429) or `"HTTP <status>"` |
| 422 | `ApiError` with `issues` | `issues` from `error.errors`, else `error.details`, each `{ path, message, code? }`; Zod-style path arrays become JSON pointers |
| Other statuses with `details` | `ApiError` | The first detail is appended to the message: `"<message>: <path>: <detail> (and N more)"` |
| Any error answer with `Retry-After` | `ApiError.retryAfter` | For 429 and 409 the message gains `" Try again in N s."` |
| Any error answer with `X-Request-Id` | `ApiError.requestId` | Message gains `" (request <id>)"` |
| A failed Google sign-in | `SignInError` with `reason` | `not-allowed` (403), `rejected` (401), `unavailable` (503), `cancelled`, `popup-blocked`, `network`, `failed` |

`ApiError.code` and `ApiError.details` carry the envelope's machine-readable parts. Typed readers turn them into
page-level outcomes: `src/shared/api/schemaErrors.ts` (`REFERENCED`, `ACTIVATION_BLOCKED`, schema version codes),
`src/shared/api/revisionErrors.ts` (publish and rollback codes); `invalidFieldOf()` in `errors.ts` gives the field a 400's
first detail names, for a form to show it there (Git Issue #62). `errorMessage()` gives a display string for any
thrown value ("Something went wrong" as a last resort).

### 8.4 Session guard (`src/shared/api/sessionGuard.ts`, `ApiProvider.tsx`)

`ApiProvider` wraps every namespace in a `Proxy`. Each call records the session generation it was made in. If it
rejects with `SessionExpiredError` and that generation is still current, every `useSessionExpired` listener runs
(`SessionProvider` is the only one). `newSession()` increments the generation on sign-in and sign-out. Pages never
catch `SessionExpiredError` themselves.

### 8.5 Addresses the client builds without a request

| Member | Address | Notes |
|---|---|---|
| `content.iconUrl(id)` | `${baseUrl}/api/content-items/:id/icon` | Loaded as an `<img>`, cookie-authenticated |
| `graphemes.imageUrl(id, v)` | `${baseUrl}/api/graphemes/:id/image?v=<updatedAt>` | `?v=` busts the browser cache after a change |
| `graphemes.soundAudioUrl(id, soundId, v)` | `${baseUrl}/api/graphemes/:id/sounds/:soundId/audio?v=…` | `v` is `updatedAt` plus a counter bumped on each audio change |
| `words.audioUrl(id, v)` | `${baseUrl}/api/words/:id/audio?v=…` | Syllable and sentence audio URLs come from the library decoders, made absolute with `baseUrl` |
| Launch URL | the app's URL with `?content=<publicUrl>` (`buildLaunchUrl` in `src/shared/api/launchUrl.ts`) | `publicUrl` comes from the API; other parameters and the hash are kept |
| Schema discovery address | `content-schema.json` beside the app URL (`schemaUrlFor` in `src/shared/api/schemaUrl.ts`) | Shown only; the server fetches it (section 20) |

### 8.6 Endpoints by namespace

Server behaviour of each endpoint: API DEVSPEC. `:code` is a language code; `scope` in requirements is
`/api/requirements/:engine` or `/api/requirements/:engine/cores/:core`.

| Namespace | Calls |
|---|---|
| `session` | `GET /api/me`; `POST /api/session` with `{ role }` (mock auth) or `{ idToken }` (Google); `DELETE /api/session` |
| `languages` | `GET /api/languages[?status=a,b]`; `POST /api/languages`; `PATCH /api/languages/:code`; `POST /api/languages/:code/status`; `POST /api/languages/:code/seed-from-template`; `DELETE /api/languages/:code` |
| `stateMachines` | `GET /api/languages/_states` |
| `languageApps` | `GET /api/languages/:code/apps`; `PUT …/apps/:appKey/state`; `PUT …/apps/:appKey/title`; `PUT …/apps/order`; `DELETE …/apps/:appKey/override` |
| `library` | `GET /api/library/summary`; `GET /api/library/assets`; `GET /api/library/assets/:id`; `GET …/:id/usages`; `POST /api/library/snapshots`; `GET /api/library/snapshots[/latest|/:id]`; `GET /api/library/assets/:id/audio-versions` (Git Issue #39); `GET` and `POST /api/library/assets/:id/reviews`, `POST /api/library/audio-versions/:versionId/reviews` (Git Issue #40); `GET /api/languages/:code/worklist` (Git Issue #41) |
| `graphemes` | `GET /api/graphemes?language=`; `GET/PATCH/DELETE /api/graphemes/:id`; `POST /api/graphemes`; `PUT/DELETE …/image`; `POST …/sounds`; `PATCH/DELETE …/sounds/:soundId`; `PUT/DELETE …/sounds/:soundId/audio`; `GET …/usages`; `GET …/sounds/:soundId/usages` |
| `phonemes` | `GET /api/phonemes?language=`; `POST`; `PATCH/DELETE /api/phonemes/:id` |
| `words`, `syllables`, `sentences` | `GET /api/<type>?language=`; `GET/PATCH/DELETE /api/<type>/:id`; `POST /api/<type>`; `PUT/DELETE …/:id/audio`; `GET …/:id/usages` |
| `uiTexts` | `GET /api/ui-texts?language=`; `POST /api/ui-texts`; `PATCH/DELETE /api/ui-texts/:id`; `PUT/DELETE …/:id/audio`; `POST /api/ui-texts/import/preview` and `POST /api/ui-texts/import` with `{ strings }`; `POST …/:id/approval` (no body); `GET /api/ui-texts/audit`; `GET /api/ui-texts/export?language=` (text) |
| `slugs` | `GET/POST /api/engine-slugs`; `GET/POST /api/core-slugs` |
| `uploads` | `POST /api/content-items` (multipart, `Idempotency-Key`) |
| `content` | `GET /api/content-items`; `GET /api/content-items/:id`; `GET …/:id/provenance[?revision=&langCode=]` (Git Issue #58); `GET /api/engines`; `PATCH /api/engines/:slug` (`orientation` or `cacheable`); `PATCH /api/content-items/:id` (`versionNotes`); `DELETE /api/content-items/:id[?force=true]`; `POST …/:id/previews`; `POST /api/languages/:code/apps/:appKey/previews` with `{ contentId? }` (Git Issue #57) |
| `gameManifests` | `GET /api/game-manifests`; `GET /api/game-manifests/:id?include=checks`; `POST …/:id/entries` with `{ appKey, expectedVersion }`; `DELETE …/:id/entries/:appKey?expectedVersion=`; `PUT …/:id/entries/:appKey/pins/:kind` with `{ itemId, expectedVersion }`; `POST /api/game-manifests` with `{ purpose, langCode, name, description? }`; `PATCH /api/game-manifests/:id` with `{ name?, description?, expectedVersion }`; `DELETE /api/game-manifests/:id?expectedVersion=` (204); `PATCH …/:id/entries/:appKey` with `{ enabled?, title?, expectedVersion }`; `PUT …/:id/order` with `{ appKeys, expectedVersion }` (Git Issue #116); `POST …/:id/promotion` and `POST …/:id/demotion` with `{ expectedVersion }` (Git Issue #122; `state` is decoded on every summary) (each write but the delete answers the manifest; packs become `parts`, an unknown problem code is kept as `other`) |
| `home` | `GET /api/home/summary` (one read; an unknown app problem code is kept as `other`) |
| `activityLibrary` | `GET /api/activity-library`; `GET /api/activity-library/:engine`; `GET /api/activity-library/:engine/languages/:code[?book=]` (reads only; an unknown app problem code is kept as `other`) |
| `requirements` | `GET scope`; `GET scope/versions[/:n]`; `POST scope`; `POST scope/versions/:n/activate`; `GET scope/log`; `GET scope/check?language=`; `POST scope/dry-run`; `POST scope/import`; `GET /api/languages/:code/assets` |
| `apps` | `GET/POST /api/apps`; `GET/PATCH/DELETE /api/apps/:id` |
| `schemas` | `GET /api/apps/:id/schema` (active); `GET …/schema/versions[/:n]`; `POST …/schema/versions`; `POST …/schema/check`; `POST …/schema/import`; `POST …/versions/:n/activate`; `GET …/versions/:n/readiness`; `GET …/schema/activations` |
| `appContents` | `GET /api/apps/:id/contents[?lang=][&proposed=true]`; `POST`; `GET/PATCH/DELETE …/contents/:cid[?schemaRevision=][&draft=true]`; `GET …/versions[/:vid]`; `POST …/versions/prepare`; `POST …/resolve`; `POST …/versions/:vid/accept` and `…/discard` (Git Issue #120) |
| `revisions` (v2) | `GET /api/revisions/live`; `GET /api/revisions/preview`; `GET /api/revisions?limit=&offset=`; `GET /api/revisions/:n[?include=json]`; `POST /api/revisions` (no body); `POST /api/revisions/:n/rollback` (no body) |
| `tokens` | `GET /api/mcp-tokens[?scope=all]`; `POST /api/mcp-tokens`; `DELETE /api/mcp-tokens/:id` |
| `users` | `GET/POST /api/users`; `PATCH/DELETE /api/users/:email` |
| `groups` | `GET /api/groups`; `GET /api/groups/:id`; `POST /api/groups` with `{ code, name, description? }`; `PATCH /api/groups/:id` with `{ name?, description?, status?, expectedVersion }`; `PUT /api/groups/:id/manifests/:manifestId` with `{ expectedVersion }`; `DELETE …/manifests/:manifestId?expectedVersion=` (each change answers the group) |
| `auditLog` | `GET /api/audit-log?limit=&offset=[&actor=][&recordType=][&from=][&to=]` (one read; an unknown kind of entry or record is kept as sent) |
| `review` | `GET /api/review/languages`; `GET /api/review/assets?language=&type=&limit=&offset=`; `GET /api/review/games?language=` (reviewers only, reads only) |
| `reviewAssignments` | `GET /api/review-assignments?reviewer=&state=&language=&limit=&offset=`; `GET …/reviewers`; `POST /api/review-assignments` (answers `{ assignment, leftOut }`); `GET …/:id`; `PATCH …/:id` with `{ title?, dueOn?, reviewerId?, cancelled? }`; `GET …/:id/items/:assetId`; `PUT …/:id/checks/:checkId/answer` with `{ verdict, comment?, contentMarker?, audioVersionId? }` |

Bodies for languages are sent with exactly the keys the API accepts (its schemas are strict); `PATCH` bodies for apps,
contents and users include only the fields being changed.

## 9. Shared data hooks and services

- **`useAsync(load, deps)`** (`src/shared/hooks/useAsync.ts`): runs `load` on mount and when `deps` change, showing
  `loading` again. The latest request wins (stale answers are dropped). `reload()` fetches again while keeping the
  current data on screen, and answers a promise that settles once the new data or error is shown (`LoadFailure`
  uses it for its "Trying again…" state). `setData(update)` replaces loaded data locally after a mutation. There is no shared cache:
  two pages asking for the same list make two requests.
- **`useStateMachine(path)`** and **`loadPickableLanguages(api)`** (`src/shared/hooks/`): the language state config
  from `GET /api/languages/_states` (labels, `pickable` states, transitions with confirm text, `initial`), loaded once
  per session. Pickers offer only languages in `pickable` states, fetched as `GET /api/languages?status=…`. If the
  config fails to load, pickers fall back to every language; if no state is pickable, they offer none.
- **`useLanguageNames()`**: display names of every language (retired included), so records that point at a retired
  language still show its name.
- **Tables** (`src/shared/ui/table.tsx`): a wide table scrolls sideways in its container; with `label` the container
  is a region of that name with `tabIndex=0`, so the keyboard can scroll it (axe `scrollable-region-focusable`).
- **Toasts** (`src/shared/ui/toaster.tsx`): `toast.show(text, 'error'?)`; each toast stays 2600 ms.
- **Confirmations** (`src/shared/ui/confirm.tsx`): promise-based `confirm({ title, description, confirmLabel,
  destructive })` replacing `window.confirm`. The dialog code is lazy; if it fails to download, a message asking for a
  page reload is shown until dismissed.
- **Form dialogs** (`src/shared/ui/form-dialog.tsx`): a dialog around a form that nothing closes while it saves; Groups,
  Manifests and Review assignments use it.
- **Pages of a list** (`src/shared/ui/pager-button.tsx`): "Previous" and "Next" are one `PagerButton`, focusable at the ends
  (`aria-disabled`), in the library, the audit log, the recording worklist, Review assignments, a content version's
  library items and the outside reviewer's page.
- **Titled panels** (`src/shared/ui/titled-panel.tsx`): the panel of one record on those pages, a region named by its `h2`,
  which a page can focus (`headingRef`), with its chips, details and actions.
- **One action at a time.** Buttons that start a write keep focus while busy (`aria-disabled`, not `disabled`; the "Can be played offline" switch uses `disabled` while busy) and a
  `useRef` flag ignores further presses. This pattern is used for sign-in, sign-out, uploads, publish, rollback, status
  moves, seeding, snapshots, deletes and language app changes.

## 10. Auth (R-01, R-02)

`src/features/auth`. Public API: `SessionProvider`, `useSession`, `useCurrentUser`, `RequireSession`,
`RequireAudience`, `RedirectIfSignedIn`, lazy `SignInPage` and `RequireRole`, and the permission model.

- **Sign-in method** is decided by the API, not the build. `httpSession` remembers `provider` and `firebase` from the
  last `GET /api/me`. `signIn` is a getter: `{ kind: 'google' }` when the provider is `firebase` with valid settings,
  else `{ kind: 'mock', signInAs(role) }`. A `firebase` answer without valid settings is a malformed answer
  (unavailable screen).
- **Mock sign-in** (API `AUTH_PROVIDER=mock`, or the in-browser mock): one button per role, `POST /api/session
  { role }`. When the server reports `configured: false`, the page notes that Google sign-in is not configured.
- **Google sign-in** (`src/shared/api/googleSignIn.ts`, `firebase/firebaseGoogleSignIn.ts`): on the first click the
  Firebase SDK chunk is downloaded; a Firebase app is initialised per project (`cl-cms-1`, `cl-cms-2`, …) with
  in-memory persistence; the tenant is set when the server names one; Google is asked to `select_account`;
  `signInWithPopup` returns an ID token, which is exchanged with `POST /api/session { idToken }`. A success answer
  without a user is treated as a failure. After a failed exchange the Firebase sign-in is ended. One sign-in runs at a
  time. Failures map to `SignInError` reasons (section 8.3); `not-allowed` shows the account's email.
- **Sign-out** sends `DELETE /api/session`, then always ends the Firebase sign-in (even if the server call failed),
  without downloading the SDK just for that.
- **Roles.** Three staff roles and two reviewer roles (`REVIEWER_ROLES`: `asset-reviewer`, `game-reviewer`; Git Issue #61).
  `normalizeRole` maps unknown or missing roles to `contributor`. `canEdit`: admin and user. `isAdmin`:
  admin. `meets(role, 'editor' | 'admin')` backs `RequireRole`. Role checks in the app only hide or refuse UI; the API
  enforces every permission (API DEVSPEC).
- **`canAddReviewers`** (Git Issue #61) and `canUseReviewAssignments` (below) are the permissions read from the session answer (`user.permissions`,
  `sessionUser` in `src/shared/api/http/dto.ts`): true for an admin where the API's `REVIEWERS_ENABLED` is on. A missing
  answer means no. `SessionUser` holds it only when it is true, and `UsersPage` reads it with `useCurrentUser()`.
- **`canUseReviewAssignments`** (Git Issue #62), read and held the same way: true for staff where the API's
  `REVIEWERS_ENABLED` is on. Without it there are no review assignments in the app (section 13.3).
- R-05 (session-only operations refuse bearer tokens) is server behaviour; the web app always uses the session cookie.

## 11. Current language (R-07, R-13)

`src/features/current-language`. Provider mounted by the signed-in shell.

- Loads pickable languages (section 9) on mount, after `useRefreshLanguages()`, on Retry, and when the document
  becomes visible again (`visibilitychange`); not on navigation. A refresh keeps the last list on screen; a failed
  refresh keeps the last list, only a failed first load is an error (with Retry).
- Chooses the language: the remembered `cms.language` if it is still in the list, else `en`, else the first one;
  `null` only when there are no languages. Choosing writes `cms.language`.
- `useRefreshLanguages()` lets the languages feature force a reload after create, rename, status change or delete (it
  also clears the language-names cache).
- `useListOnLanguageChange(listPath)` and `useStillChosen()` let item pages leave or ignore results that belong to a
  language that is no longer chosen.
- `RequireLanguage` renders its child for the chosen language, or a loading state, an error, or "No languages yet".
- Consumers: library, requirements (as the starting language), graphemes and words forms, language form.

## 12. Languages (R-06, R-07, R-08, R-09, R-29, R-30)

`src/features/languages`. Exports `LanguagesPage`, `LanguageForm`, `LanguagePage`.

### 12.1 List and status (R-06, R-07)

- `LanguagesPage` loads `api.languages.listWithCounts()` (`GET /api/languages`, all statuses) and the state config.
  A status filter (`all` or one state, with counts) is applied in the browser.
- Row actions for editors (`LanguageRowActions`): one button per transition the config lists from the row's status;
  when the transition has `confirm` text, a destructive confirmation is shown first. The move is
  `POST /api/languages/:code/status`; whether it is allowed is the API's answer (a refused move shows the API's
  message). After any attempt the list and the config reload and the header picker refreshes.
- Focus after a change or a delete (both set `changed` before the list reloads; Git Issue #150) goes to the same
  row's control, or to the filter group when the row left the filtered list or was deleted, or to "Add language"
  when no language is left and the filter went with the table.

### 12.2 Create and edit (R-06, R-08)

- `LanguageForm` at `/languages/new` and `/languages/:code/edit` (editors), sibling routes of the list under
  `RequireRole requires="editor"`. The edit page loads `listWithCounts()` itself. Cancel and a save go to
  `location.state.from` when it starts with `/languages/` (the language page's "Edit language" link sets it), else
  `/languages`. Client checks: display name required; on create, code required ("Language code is required"). The code is trimmed and lower-cased; other fields are trimmed. Defaults: script `Latin`,
  direction `ltr`. Status is never sent.
- On create, an optional "seed from the English template" checkbox calls `POST …/seed-from-template` after the
  language exists. A failed seed is reported as an error toast; the language stays created.
- "Seed from template" is offered on a row only while its status equals the config's `initial` state (`draft`). The
  API may be called repeatedly (no duplicates, per R-08).

### 12.3 Delete (R-09)

- Delete is disabled in the browser when the row's `games` is above zero; the reason gives the number:
  "Cannot delete: this language has <n> game(s). Remove its content first." Otherwise
  a confirmation, then `DELETE /api/languages/:code`. The API's own
  refusal (409, content still present) is shown as an error toast.
- When the answer has no `games` (an API from before part 1 of Git Issue #45), the client's decoder (`languageWithCounts`
  in `dto.ts`) takes the sum of `gamesInProduction` and `gamesInDevelopment`. Part 2 removes this fallback.

### 12.4 Language page and Apps tab (R-29, R-30)

- `LanguagePage` (`/languages/:code`) finds the language in `GET /api/languages` (no single-language call). Unknown
  code shows "Language not found". Tabs: Apps (default) and Details (`?tab=details`); Details links editors to the
  edit form.
- `LanguageAppsTab` loads `GET /api/languages/:code/apps` (apps, problems, packs, `visibleCount`, and `manifest
  { id, version, state? }`, null or left out when the language has none; an API from before manifest states leaves out
  `state`, and the tab then shows no state word and applies no QA lock; the Manifests page reads a summary without
  `state` as `production`). A notice says that `draft` and `retired`
  languages are not published.
- Git Issue #124: the list is the language's manifest (the API's #121, #124); a line names its version and state (a
  word) and links `/manifests/<id>`. While its state is `qa` the tab is read-only for every role, with a note saying
  why (the API refuses each change with 409 `MANIFEST_IN_QA`).
- Editors can switch an app on or off, remove and re-add it, retitle it (empty restores the default; saved on blur
  when changed), move it up or down or drag it, and reset it (on, default title, same place; offered when the app is
  off or has an edited title, `canReset`). Reordering sends the whole order of the apps that are not removed in one
  `PUT …/apps/order`. Each change changes the language manifest only; removing takes the game out with its title, so
  a removed or re-added app shows its default title (`withState`), and the API adds a re-added app at the end.
- **Optimistic updates.** Each change is shown at once (`withState`, `withTitle`, `withOrder`, `withReset` in
  `model/appRows.ts`), then saved; the API's answer replaces it. On failure the last answer is shown again with
  "Couldn't save the change, so it was undone: <message>". Reset answers 204, so the list is read again. One save
  runs at a time. A 404 while loading means the language was deleted.
- Problems (`missing-runtime`, `invalid-engine-settings`, `missing-book-pack`, `missing-icon`, `pack-not-ready`, and
  any unknown code) are turned into sentences by `model/problemText.ts`. Changes go live only at the next Publish.
- A row's "Goes live: <packs>" is `goesLiveText` (`model/appRows.ts`): the pack versions for an app that is on,
  published or not, and nothing for one that is off or removed (Git Issue #150).
- "Play draft" on each row that is not removed opens `DraftPreviewDialog` (section 18, Git Issue #57), for every staff role
  and also while the manifest is in QA: it changes nothing.

## 13. Library (R-10, R-11, R-12, R-13, R-14)

`src/features/library`. `/library`, inside `RequireLanguage` (the header's language).

- **View in the URL** (`model/libraryParams.ts`): `tab` (`letters`, `phonemes`, `syllables`, `words`, `sentences`;
  default `letters`), `audio` (`any`, `missing`, `linked`), `mediaDrafts` (`any`, `pending`, `none`; Git Issue #83,
  sent as the list's `mediaDrafts`), `review` (`any` or a review state; Git Issue #40, sent as the list's `review`), `usedBy` (`any`, `none` or an app id), `q` (at most 100
  characters), `page` (1-based, at most 1 000 000), `asset` (selected id). Unknown values fall back to defaults. A tab
  change or selection pushes a history entry; other changes replace it. Switching tab clears filters, page and
  selection. Switching language resets to page 1 with nothing selected.
- **Data.** `GET /api/library/summary?language=` (counts and latest snapshot id), `GET /api/apps` (for the "Used by"
  filter), and `GET /api/library/assets` with `language`, `type`, filters, `limit` 50 and `offset`. The search box is
  debounced 300 ms. The selected asset's panel loads `GET /api/library/assets/:id` (detail with `usedBy` and
  `mediaDrafts`).
- **Media drafts** (Git Issue #83, R-58; `AssetMediaDrafts.tsx`, `model/mediaDrafts.ts`): the detail's `mediaDrafts`
  (decoded in `http/libraryDto.ts`, `[]` from an API without them; a draft whose `fileUrl` is not on the API's own
  origin is dropped, as audio addresses are) show as the panel's "Waiting for review" section for every role. The file
  loads through its URL with the session (`<img>`, `<audio controls preload="none">`); the API serves it to any
  signed-in caller, contributors included (the mock hands every role the file as a data URL). Editors accept
  (`POST /api/library/media-drafts/:id/accept`) or discard (`…/discard`, after a confirmation); the panel reloads and
  the page's `onChanged` refreshes the row. A 409 or 404 says the draft is no longer waiting and offers Reload.
- **Recordings** (Git Issue #39, R-60; `AssetRecordings.tsx`, `versionWhat` in `model/mediaDrafts.ts`): opened by the
  person, the section loads `GET /api/library/assets/:id/audio-versions` (decoded in `http/libraryDto.ts`, a version whose
  `fileUrl` is not on the API's own origin dropped) and loads it again whenever the panel's asset is read again. Files play
  through their URL with the session (`<audio controls preload="none">`). An upload's note is the multipart field `note`
  (`fileForm(file, note)`), left out when empty: `uploadAudio(id, file, note?)` of words, syllables and sentences and
  `uploadSoundAudio(id, soundId, file, note?)`; the field is `shared/ui/note-field.tsx`, which `MediaFile` shows when it
  is `kept` (a letter's sounds; its removal then says the recording is kept). `inSoundOrder` and `versionWhats` in
  `model/mediaDrafts.ts` order a letter's recordings as its sounds and number the names that read the same. A media draft's `note` is null from an API without it. Needs the API's part of Git Issue
  #39, which is released first: an older API answers the list with a 404, shown as a failed load.
- **Review status** (Git Issue #40, R-61; `AssetReviews.tsx`, the words and tones in `shared/lib/reviewLabels.ts`, shared with section 13.3): the current state
  comes with the asset, on the list and the detail, and with each audio version (`review`: `state`, `reviewedAt`, and for an
  asset `changedSince`), so no extra read shows it. The history, `GET /api/library/assets/:id/reviews`, holds the item's
  entries and its recordings' together; it loads when a section is opened and each shows its own by `audioVersionId`. It is read as one page of the newest 200. A
  save posts to the asset or to the recording (`api.library.addReview`, `addRecordingReview`) with the asset's `contentMarker`
  as the panel read it (omitted for an API without it), so a 409 `REVIEW_CONTENT_CHANGED` (`isReviewedContentChanged`) keeps a review off content its writer never saw; then it reloads the history, the
  panel and the row. The page refuses what the API would (neither a state nor a comment, `problemFound` without one). An
  API from before Git Issue #40 sends no `review`: it reads as `notReviewed`. Needs the API's part, which is released first.
- **Editors only** see "Take snapshot", "Add or upload", Edit, Delete and audio buttons; contributors get a read-only
  note.
- **Add** (`AddAssetDialog`) uses the type's form: `GraphemeForm` (graphemes feature), `PhonemeForm`, `SyllableForm`,
  `SentenceForm`, `WordForm` (words feature). Words, syllables and sentences can carry an audio file, uploaded after
  the item is created; if the upload fails the item stays and the dialog says so. A form awaits `onCreated` and reports
  `onBusy`, so the dialog stays shut to closing, and the form to a second create, until the upload ends.
- **Edit** (`EditAssetDialog`) loads the item from its own endpoint (phonemes from the language's phoneme list) and
  saves with `PATCH`. Each form reports `onBusy`, which the dialog passes to `AssetDialog` as `busy`, so it does not close
  while a save runs (Git Issue #200).
- **Delete** (`AssetActions`): a confirmation saying what is removed with it, then `DELETE`. A 409 `REFERENCED`
  answer shows how many contents use the asset, with a "Show where" button that moves focus to the "Used by"
  section (R-12). Focus does not move on its own.
- **Snapshot** (`SnapshotAction`): `POST /api/library/snapshots { languageCode }`; the answer's `unchanged` flag
  decides "Snapshot <id> created" or "No changes since <id>". The summary reloads after it. Listing or reading older
  snapshots exists in the client (`library.snapshots`, `latestSnapshot`) but no screen calls them until
  after cutover, by decision (#78, 2026-12-28). One snapshot has a read-only page, `SnapshotPage`
  (`/library/snapshots/:id`, `library.snapshot`), reached from a version's provenance (section 17, Git Issue #58).
- **Client checks** (`model/assetRules.ts`, plus the graphemes and words rules): phoneme label and IPA, syllable text
  (100), sentence text and gloss (500), grapheme text (100), word text (100), gloss (500), at most 20 tags of 40
  characters each. Media files (`src/shared/lib/media.ts`): images PNG, JPEG, WebP; audio MPEG, WAV, OGG, WebM (and
  common browser aliases); at most 5 MB, checked when chosen.
- **Playback**: `useAudioPlayback` plays one recording at a time.

### 13.1 UI text (R-47, R-48, R-49)

`src/features/ui-text` (Git Issue #43, `specs/043-ui-text`). `/ui-text`, in the "Language library" group; the page
works in the current language (section 11) and carries the picker in its header, so the top bar leaves its own out.

- **View in the URL**: `tab` (`audit`; anything else is the Strings tab) and, on a language other than English,
  `show` (`missing`, `draft`, `outOfDate`, `approved`; anything else shows all). Picking another language in the
  header clears `show`, except when a count in the audit picked it.
- **Data**: `uiTexts.list('en')` and, on another language, `uiTexts.list(code)`, joined by app key in the English
  order (`model/uiText.ts` `rowsOf`); a key without a translation is "missing". The Audit tab reads `uiTexts.audit()`.
- **English** (editors): "Import English file" (`ImportDialog`) reads the chosen file, refuses one that isn't a JSON
  object (`parseStrings`), shows `previewImport`'s report, and saves with `importStrings`; "Add a string" creates one
  at the end. Once saved, `UiTextDialog` is that string's edit dialog: its title and key follow the saved record, not
  the empty row it was opened with (Git Issue #150).
- **Rows** (editors): "Translate" or "Edit" opens `UiTextDialog`: save (`create` or `update`), delete with a
  confirmation, the recording (upload, replace, remove; the media rules of `src/shared/lib/media.ts`), and for a
  translation the review: its state, who approved it and when, the English it was written for when out of date, and
  "Approve" or "Approve as is" (`approve`), held back while an edit is unsaved.
- **Download** (everyone): `uiTexts.exportFile(code)`, saved byte for byte as `<code>.json` through an object URL
  (`saveTextFile`); a failure is a toast.
- **Contributors** see the lists, the audit and the download, with a read-only note. With no English strings, the
  empty texts tell a contributor that an editor imports the English file, an editor to import it (`noUiText`,
  `noEnglishUiText` in `model/uiText.ts`; Git Issue #150).
- **Client checks**: only the file's JSON shape. Keys, lengths and placeholders are the API's to refuse, and its
  messages are shown as they come.

### 13.2 Recording worklist (R-63)

`src/features/worklist` (Git Issue #41, `specs/041-recording-worklist`). `/library/worklist`, every staff role, one read:
`library.worklist(language, { type, neededBy, limit, offset })` (API DEVSPEC section 42). The library links to it from
`LibraryHeader`; the page carries the picker in its header, so the top bar leaves its own out.

- **View in the URL** (`model/worklistParams.ts`): `type` (`grapheme`, `syllable`, `word`, `sentence`), `neededBy` (`any`
  or a game's id) and `page`, 50 rows each; an unknown value is read as unset, and every change replaces the history
  entry. Picking another language clears them, and no request goes out for the new language with the old game.
- The last answer of the language stays for the filters and the games while the next one loads, and for the page buttons
  while another page of the same view does; a page past the end goes back to the last one. `FilterBar`'s `summary` is a
  `role="status"` that is always there, empty while a view loads. A 400 with a game in the filter shows the API's message with "Clear filters".
- `WorklistGames` shows the answer's `games`; `WorklistTable` the rows, with a button for each missing recording for
  editors. `UploadRecordingDialog` takes a file (`shared/ui/audio-file-field.tsx`, which checks it with `checkFile` and is also the library's
  "Add" dialog's) or a recording, the last of the two, and calls what the library's panel calls:
  `uploadAudio(id, file, note?)` of words, syllables and sentences, or `graphemes.uploadSoundAudio(id, soundId, file,
  note?)`. After it the page goes to page 1, or reads page 1 again, and moves focus to its heading: a page is of the list
  as it is when read. A recording saved onto the answer on screen has no upload until the next answer. A dialog closed
  after a failed attempt (`onClose(attempted)`) reads the same page again. Every way of closing it asks first (`useConfirm`)
  while the recorder holds a take or is recording (Git Issue #200); a chosen file is still on the person's disk, so it
  is not asked about.
- **To be created** (Git Issue #41, slice 3, `specs/191-worklist-placeholders`): `WorklistTable` shows the answer's `toCreate`
  before the items, on page 1 only, as the lines are not paged (an answer without `toCreate`, from an API rolled back, reads as none); `model/toCreate.ts` words them. "Add" opens the library's
  `AddAssetDialog`, which `features/library/index.ts` exports, through `lazy(() => import('@/features/library'))`: a static import
  between two lazily loaded chunks fails `npm run size`. Its props `startTags`, `note` and `audioLater` are for this page; the
  library leaves them out. `onAdded` reads the list again at once; closing the dialog then moves focus to the list's heading
  (the page does not change: the lines are on page 1 only).
- **Recording in the browser** (Git Issue #41, slice 2, `specs/175-worklist-recording`): `components/useRecorder.ts` on the platform's
  `getUserMedia` and `MediaRecorder`, no library. `model/recorder.ts` picks the first format the browser records of WebM and
  Ogg (Opus), what the API accepts of what browsers record; there is no recording with none of them (Safari before 18.4 has
  only MP4) or without `navigator.mediaDevices` (a page not on HTTPS or localhost). A take is a `File` of the bare type
  (`recording.webm`, `audio/webm`), so it goes through the same upload. Data comes each second and the recorder stops 256 kB
  before 5 MB. The microphone's tracks are stopped on stop, when the recorder cannot start, when the dialog goes away or a file is chosen
  instead, and when the browser gives them only after that. What a browser records is stored as it is: WebM and Ogg may not play on older iPhones and iPads.
- The mock (`mock/worklist.ts`) works the list out from its own library. Its requirement checks match no library item, so a
  game's need comes from the rules in force there (`MockRequirementLists.rules`): an unrecorded item that fails the blocking
  `audioRequired` validation of a rule that is short of items, unless its text is too long for the rule. It does not count a word's stones
  (`maxStones`). `toCreate` comes from the same rules, as the API works it out: a text over a rule's blocking longest text does not count, unless every item must pass. It sorts with the API's collation and refuses a bad `type`, `limit` or `offset` with 400.

### 13.3 Review assignments (R-65)

`src/features/review-assignments` (Git Issue #62, `specs/062-review-assignments` and `specs/197-review-assignments-slice2`), one lazy chunk with two pages
(`loadReviewAssignments`, prefetch key `/review-assignments`), every staff role. The rules are the API's (its DEVSPEC
section 44); this app decides none of them again except to say early what a form lacks.

**Off until the review flow is on.** Without the session's `canUseReviewAssignments` (section 10) the menu has no item, and
the layout route `RequireReviewAssignments` (`src/app/pages`) shows `NotFoundPage` at both addresses, with the breadcrumb
"Not found", without loading the feature's code or calling the API (which would answer 404). An API from before the
permission counts as off. The audit log's type filter still offers "Review assignments": it reads past entries.


- **The list** (`AssignmentsPage`): the view is in the URL (`model/assignmentParams.ts`); an editor's opens on
  `reviewer=me`, and a contributor, who can't be assigned, has no such filter. An unknown value is read as unset, and a
  page past the end goes back to the last one.
- **Forms** (`NewAssignmentDialog`, `AssignmentActions`): `model/formProblem.ts` puts a refusal at its field
  (`invalidFieldOf`) or over the whole form. The number of items comes from `library.assets(…, limit: 1).total`. The change dialog sends only the fields that differ, and keeps
  what was typed on a refusal; after a 409 the assignment is read again when the dialog closes, since a cancelled one has no change
  dialog to keep the typing in.
- **Answering** (`AssignmentPage`, `ItemPanel`, `CheckForm`): who may answer is worked out from the reviewer's email, the
  session's and `canReview`; the API checks it again. Answers being written are kept by check id for the whole assignment
  (`model/answers.ts`), so changing the item loses none, and `useUnsavedChanges` guards the page. The item is read when it
  is shown, with its content marker and its recordings' versions, which go with each answer; the answers of one item are
  sent one by one, each stored in the page as it lands, so a refusal halfway leaves only the rest to send. While they are sent
  the page (`saving` in `AssignmentPage`) keeps the item and the fields as they are, so nothing is typed that the answer
  would drop and no second panel can send again. On 409 `REVIEW_CONTENT_CHANGED` the item is read again, in the list too, the
  comments stay and the unsent answers are cleared; `again` on those drafts has whatever is answered then sent, also when it
  equals the stored answer. A check `verdictsFor` leaves no answer for is shown read only, and is
  neither asked for nor sent. Any other refusal
  reads the assignment again without `useAsync`'s `reload`, whose error would take the page's place.
- **An item answered in part**: `ItemPanel` sends the checks `isChanged` says were written on and asks for what an answer
  lacks only on those; with none written on it asks on the open ones. `isOpen` (`model/assignmentWords.ts`) is an item with an open
  check, "To do" or "Part done": the first of them opens with the page, and `nextOpenItem` goes from one to the next.
- **Changed since its review**: `changedSince`, on the item and on each recording, is false when an API from before it
  leaves it out. `ItemPanel` clears the one a stored Yes or Problem was about. A check answered before the change shows no
  choice, and what is chosen is a draft with `again`, so an equal answer is sent too; it counts as unanswered when the item is
  saved. "New assignment" with "Audio only" reads the range from the library, 200 at a time, until an item has `changedSince`.
- **A draft names what it is about** (`about`: the content marker, and the recording's version). When the item is read again
  and is something else, its verdict is cleared and its comment stays, as after a 409 `REVIEW_CONTENT_CHANGED`. Nothing stays when
  the comment is the stored one and the check is asked again anyway.
- **At the end** (`finished` in `AssignmentPage`) the library's `review=changed` list, 200 at a time, says how many of the
  assignment's items are marked changed. That is an item's own mark; one on a recording alone is not counted.
- **Cancelling** is offered until the assignment is done. The API decides: after its 409 the assignment is read again.
- **The item list** (`ItemList`) can hold 500 rows: they are memoised with plain values, so a keystroke renders one row at
  most, and only one is a tab stop (roving `tabIndex`).
- **Focus**: the list hands `{ justMade: true }` over in the router's state, so only an assignment just made focuses its title
  (`model/justMade.ts`); the title also takes the focus when a change of the assignment takes the focused control away.
- **Recordings** play through the browser's own `<audio controls preload="none">`, as on the outside reviewer's page
  (section 7.5). A file address that is not on the API is dropped, as the library's are, but the recording stays, with
  `fileUrl` null: it is there, only not playable here.
- `answeredBy` (who gave an answer, for editors) is read when the API sends it, else null; no page shows it yet.
- The mock (`mock/reviewAssignments.ts`) keeps the API's rules in memory and writes the same review entries as the
  library's own form. Its seed has an editor's overdue assignment and an admin's done one.

## 14. Graphemes (R-10, R-11, R-12)

`src/features/graphemes`. No route of its own since spec 016; exports `GraphemeForm` and `GraphemeImage`, used by the
library.

- Text required, at most 100 characters; notes optional. Create, save and delete (with confirmation) for editors;
  read-only for contributors.
- Picture: upload, replace, remove (`PUT/DELETE /api/graphemes/:id/image`); the shown URL carries `?v=<updatedAt>`.
- Sounds: add one of the language's phonemes the grapheme lacks, or create a phoneme (label required, IPA optional)
  and add it in one step. Each sound's audio can be uploaded, replaced, removed. A sound whose removal is refused
  lists where it is used (`GET …/sounds/:soundId/usages`).

## 15. Words (R-10, R-11)

`src/features/words`. No route of its own; exports `WordForm`, used by the library.

- Text, gloss, tags (typed as a comma-separated list) and ordered segments. Segments are grapheme sounds of the
  language, built with `SegmentBuilder`: append, move up or down, remove (buttons, no drag), and "Auto-fill from
  text". A non-blocking notice shows when the segments do not spell the word (case and spaces ignored). Saved as
  sound ids. Create, save, delete with confirmation; read-only for contributors.

## 16. Upload (R-16, R-18, R-26)

`src/features/upload`. `/upload`, all roles; the three upload cards for editors and admins only (Git Issue #83: the
API answers 403 to a contributor's session; tokens, `upload` tokens included, still upload), contributors seeing the reserve
cards and a note.

- Loads `GET /api/engine-slugs`, `GET /api/core-slugs` and pickable languages.
- **Reserve** an engine slug, or a core (book) slug for an initialized engine that has a core level (R-16). The slug
  is checked first against the API's `ContentSlug` rule (`slugProblem` in `model/uploadRules.ts`: trimmed,
  `^[a-z0-9][a-z0-9-]*$`, at most 64 characters), before the "permanent" question; one that breaks it gets a message
  in the form's words and nothing is sent (Git Issue #150).
- **Engine upload**: ZIP (`accept=".zip"`), notes, and engine settings (title, URL template, has core level,
  orientation), always sent, trimmed (`engineUploadMeta`).
- **Core upload**: engine, book slug, book title, notes, ZIP. Only for initialized core-level engines.
- **Language pack upload**: engine, language, book (only for core-level engines), notes, ZIP and a PNG icon
  (required; at most 2 MiB, checked in the browser before sending).
- **Idempotency** (`src/shared/api/http/uploads.ts`): each upload keeps an `Idempotency-Key` per `File` and per
  fingerprint (kind, fields, icon identity) until the server gives a definite answer. Success and definite refusals
  (4xx other than 429 and a 409 with `Retry-After`) forget the key; no answer, 5xx, 429, an in-progress 409 or an
  unreadable 2xx keep it, so a resubmission replays instead of storing a second version. A new icon gets a new key.
- **Requirements notice** (R-26): an engine or core upload's answer may report what happened to the ZIP's
  `asset-requirements.json` (`saved`, `unchanged`, `invalid`, `error`); the card shows it until the next upload, with
  a link to that game's or book's requirement versions.
- **Schema notice** (R-18, R-23; Git Issue #119): an engine upload's answer may report what happened to the ZIP's
  `content-schema.json` (`schema`: `none`, `proposed` with `appId`, `unchanged` with `appId` and `revision`,
  `unlinked`, `invalid` or `error` with `message`; absent or `null` reads as null). The engine card shows it until
  the next upload (`schemaOutcome` in `model/uploadRules.ts`), linking a proposal to the app's schema builder (for
  admins only, who alone can open it) and a match to its schema versions, by path.
- Upload size limits are the server's (API DEVSPEC); the client checks only the icon size.
- **Success message** (Git Issue #148): "<What> uploaded (v<n>). Publish doesn't ship it until a manifest pins it: move
  the pin to it, or add the game, on Manifests."; a language pack says "<language>'s manifest" (the answer's
  `languageDisplayName`, else the languages list's name, else the code). An upload changes no manifest (API spec 121,
  FR-010), and the answer doesn't say whether the game is already in the language's manifest, so one sentence names
  both routes.

## 17. Inventory: content versions (R-17, R-19, R-20)

`src/features/inventory`. `/inventory`, all roles.

- Loads `GET /api/content-items` and `GET /api/engines` together and groups items engine → core → language pack
  (`model/buildTree.ts`). An engine's and a core's "<n> lang" count each language once (`languageCount`), not each
  version; the version buttons ("Delete this version", the notes) and the preview name the version's game
  (`gameTitle`: the engine's title, or "<book> (<engine>)" for a book's packs) (Git Issue #150).
- Shows on each version the manifests that pin it, from `pinnedBy` (`model/pinnedBy.ts`: "Pinned by" the first three
  names, then "and <n> more", every name in the tooltip; nothing when none does; a badge that leaves names out is
  focusable, shows the tooltip on hover and keyboard focus and has the full sentence as its description, as
  `LocalTime` does), not which version is newest: since
  the API's #121, Publish ships the language manifests' pins (Git Issue #148). There is no promote or demote control on
  this page.
- Editors: set an engine's orientation and offline flag (`PATCH /api/engines/:slug`, R-17), edit version notes in a
  dialog (`PATCH /api/content-items/:id`), delete a version (R-19). Delete confirms first; a 409 `VERSION_IS_LIVE`
  asks again ("Delete anyway", `?force=true`) and tells the editor to publish again afterwards. A 409
  `VERSION_IS_PINNED` (a manifest pins the version; `force` does not skip it) shows an error toast naming the
  manifests from `details.manifests` and saying to move their pins on Manifests first (Git Issue #123). The deleted
  line is dropped in place.
- Language pack lines show the pack icon and open the preview dialog (section 18).
- **Provenance** (R-66, Git Issue #58): each version's number links to `/inventory/versions/:id` (`VersionPage`), every
  role, read only. It reads `content.item(id)` and `content.provenance(id)` together; a 404 or a 400 reads as "doesn't
  exist". People are ids and roles, as the API sends no name or email. `published` is the newest Publish that sent the
  version, with its languages: snapshot (a link to `/library/snapshots/:id`), review-state counts and `record: null` for
  "not recorded". The API lists the items only for one language, so a version sent in several reads them with `langCode`
  and `revision` when "Show the <n> library items" is pressed. That answer holds them all; the table shows 50 at a time with
  the shared `PagerButton` (`src/shared/ui/pager-button.tsx`), asking for nothing more. The Publish page shows the warning
  `PROVENANCE_NOT_RECORDED` in the API's words, as it shows any other.
- No link leads to the requirements screens from here; they are reached from the activity library (section 17.1).
- Not built in the web app, by decision (#78, 2026-12-28): removing superseded versions after a preview (part of R-19).
- `InventoryItem` has no channel: the decoder ignores the `status` the API still sends (spec 044).
- `InventoryItem.pinnedBy` lists the manifests that pin the version (`{ id, name, langCode }`, in the API's order: by
  language, its language manifest first, then by name), decoded from `ContentItem.pinnedBy`; the API leaves it out when
  none does and on an upload's answer, which reads as empty (Git Issue #148).

### 17.1 Activity library (R-21; R-17, R-19, R-26, R-27, R-28 read only)

`src/features/activity-library`. `/activity-library`, all roles, read only (Git Issue #46, F6).

- Loads `GET /api/activity-library` and shows it as nested lists of links: engines (in the API's order, by title),
  a book player's books, and each game's or book's language tiers, each with its version count and newest version;
  "Not set up" for an engine or book without a record.
- The pick is in the address (`?engine=`, `&book=`, `&language=`; `model/activityLibrary.ts` reads and writes it).
  Picking a node replaces the history entry, so Back leaves the page. The picked link has `aria-current`.
- The detail panel (`ListDetailLayout`, named "Details") loads the pick's detail: an engine or a book from
  `GET /api/activity-library/:engine` (settings, versions newest first, none marked as what the next Publish uses (Git Issue #148), the
  requirements list in force: source, revision and rule count; a book's own list applies on top of the game's); a
  language tier from `GET …/languages/:code[?book=]` (versions, the language's app with its state, whether the next
  Publish ships it and its problems, and the library check per rule with failing items behind a toggle).
- A 404, or a 400 for an address the API refuses, says the node isn't there (an unknown engine or book, a tier with no
  versions); any other failure shows the reason with "Try again", for the tree and for the detail.
- The check path (R-27, Git Issue #75; keeping one decided 2026-12-15): an engine's and a book's details have "Check
  a language" (`CheckLanguagePicker`): a select of `loadPickableLanguages` (a failure shows the reason with "Try
  again") whose choice shows a link to that language's node (choosing alone does not navigate; the link is a pick, as
  in the tree, and replaces the history entry). A language node with no versions (the tier's 404 or 400; `NoVersions`)
  has a detail heading, the language's name from `loadPickableLanguages` or its code, says so under it and then shows
  `LanguageCheck`, which calls `GET /api/requirements/<scope>/check?language=` (`requirements.check`); so does a tier
  whose `library` is null (no app). `checkFromRequirements` (`model/activityLibrary.ts`) maps the answer to the per-app
  check's shape, and `LibraryCheck` shows both. The check's 404 or 400 reads "No check: … isn't in the languages list,
  or the game or book isn't known"; another failure shows the reason with "Try again". Nothing here changes data.
- A pick (a plain click on a tree link or on "Check <language>") sets a pending-pick flag the page holds
  (`PendingPickContext`, `components/pickCount.ts`; `mark()` sets it, `take()` reads and clears it). The first detail heading mounted afterwards takes it and focuses (scrolled into view when
  the layout is one column, below `lg`); a heading already on screen does not, and a detail failure takes it and
  leaves focus on the picked link. The first load from the address sets no flag, so focus does not move.
- Changes stay elsewhere: links to Content versions (section 17), the requirement versions screen (section 19) and
  the language's app list (section 12.4). A language tier also links to the language's asset set on Language assets
  (`languageAssetsPath(code, engine, book)`, section 19), carrying the tier's game and book so Language assets leads
  back to it. It took over the Asset requirements check page (Git Issue #75).

## 18. Preview (R-20)

`src/features/preview`. `PreviewDialog`, opened from the inventory.

- Each open calls `POST /api/content-items/:id/previews` (a new 30-minute capability URL every time), then fetches
  the entry URL once with `credentials: 'omit'` to check it answers; a failure shows "Preview entry failed (HTTP n):
  <reason>".
- The game runs in an `<iframe>` with `sandbox="allow-scripts allow-pointer-lock allow-popups"` (no same-origin),
  framed as portrait or landscape from the engine's orientation.
- Console: the dialog listens to `message` events whose `source` is its own frame and reads
  `{ type: 'cr-preview-log', level, msg }`. Only `[CR-load] window.load` or any line from the game itself counts as
  "running"; with no such line after 25 s (`WATCHDOG_MS`) the boot is reported as hung.
- The dialog title is the item's title. `PreviewInfo` has no channel; the decoder ignores the one the API still sends
  (spec 044).
- **Draft preview** (Git Issue #57). `DraftPreviewDialog`, opened from a language's Apps tab, plays a game with the library
  as it is now: `content.draftPreviewInfo` posts to `/api/languages/:code/apps/:appKey/previews` and checks the entry
  the same way. It shares the frame, sandbox, console and watchdog (`PreviewBody` takes how to create its preview). A
  note above says it is a draft. With several gameplay documents (`contents`) a select chooses one: that makes a new
  preview with its `contentId`, and the select stays, with focus. The mock answers from its app list and the contents of
  the schema app linked to the engine (its seed links none, so mock mode answers the API's 409).

## 19. Requirements and language assets (R-26, R-27, R-28)

`src/features/requirements`. Screens first built as trials (CLT-129, CLT-130) under `/inventory/requirements`,
reached from the activity library (section 17.1) and the upload result. They stay as standing screens reached from the
activity library (decided by George Dzavashvili on 2026-12-15), which settles Git Issue #75's open question.

- **Check**: removed (Git Issue #75). The Asset requirements page (`RequirementsPage`) is retired into the activity
  library, which checks any pickable language through `requirements.check` (`GET scope/check?language=`, section
  17.1); its address redirects there, or to Language assets for a link with only a language
  (`src/app/pages/RequirementsRedirect.tsx`).
- **Versions** (`RequirementVersionsPage`, all roles; Activate for admins): versions and change log
  (`GET scope/versions`, `GET scope/log`), one version's rules, `POST scope/versions/:n/activate`; a note when a
  version from an uploaded ZIP waits to be activated (`waitingVersion`). Links "Edit list" (admins) and "Back to the
  activity library" (`activityLibraryPath`: the game's or the book's node).
- **Builder** (`RequirementsBuilderPage`, admins, R-26): starts from the latest version, `?from=N`, or the server's
  built-in draft. Rules are edited as strings; number fields are checked before sending (an empty minimum count is an
  error). Dry-run against a language (`POST scope/dry-run`), save as a new version with a note and `baseRevision`
  (`POST scope`), or import an `asset-requirements.json` file (`POST scope/import`; "Import a file" is a button that clicks a hidden file
  input). Its own "Versions" and "Back to the activity library" links, the
  sidebar and browser Back ask before discarding edits (`useUnsavedChanges`, section 28.1), and a `beforeunload`
  warning covers closing or reloading the tab.
- **Language assets** (`LanguageAssetsPage`, all roles, R-28): `GET /api/languages/:code/assets`: the language's
  asset set, each published app's check, and the estimated download size. Informational only; nothing here blocks
  Publish. Reached from a language tier on the activity library (`?language=&engine=[&book=]`); its "Back to the
  activity library" opens that game's or book's node for the language in the address (`activityLibraryPath(scope,
  language)`), or the page with nothing picked when the address has no `engine`. Picking another language keeps
  `engine` and `book`.

## 20. Apps: gameplay data and schemas (R-22, R-23, R-24, R-56, R-57, R-62)

`src/features/apps`. Routes in section 7. "Game library" in the navigation.

### 20.1 Apps (R-22)

- `AppListPage`: `GET /api/apps`, sorted by name. Admins register, edit (name and URL only) and delete apps. Client
  checks: name required (trimmed); URL absolute http(s) without user info.
- A new app gets its schema from the builder, sent as `definition` and saved as revision 1 (active); an app may be
  created without one (`SCHEMA_MISSING`).
- **Engine link** (spec 053; the API's spec 040): `AppSummary` and `App` carry `engineSlug` (`string | null`; an
  answer without the field reads as `null`). `AppListPage` shows it in an "Engine" column. `EngineLinkCard` on the app
  page states it; for admins it reads `GET /api/engines` and `GET /api/apps` (which engines exist and which app holds
  each, `model/engineLink.ts`) and saves with `PATCH /api/apps/:id { engineSlug }` (`null` unlinks; nothing else is
  sent). A move or unlink asks first. A 409 `ENGINE_ALREADY_LINKED` is read with `engineLinkedOf`
  (`src/shared/api/schemaErrors.ts`: `engineSlug`, `appId`, `appName`) and reloads the picker, keeping the refusal's
  message while it loads and if that reload fails; other refusals show the server's message. Linking on create and `GET /api/engines/:slug/schema` are not used.
- The mock follows the API's link rules: initialized engines only (400 `VALIDATION_ERROR` at `engineSlug`), one app
  per engine (409 `ENGINE_ALREADY_LINKED`), a trimmed slug, re-linking the same engine is a no-op, admins only. Seeded
  apps start unlinked, except Feed The Monster, linked to `feed-the-monster` so that its schema proposal can exist.

### 20.2 Schema builder and versions (R-23)

- `SchemaBuilderPage` (admins) edits a definition tree in page state (`model/definition`). Each edit is checked by
  the server after a 400 ms pause (`POST /api/apps/:id/schema/check`, `builder/useSchemaCheck.ts`); only the latest
  answer counts, and saving waits for a check without errors. The version field is pre-filled with the server's
  suggestion; breaking and additive changes are listed. Save: `POST …/schema/versions`. Its "Back to app" link, the sidebar and
  browser Back ask before discarding edits (`useUnsavedChanges`, section 28.1), and a `beforeunload` warning covers
  closing or reloading the tab.
- **Reference kinds** (`ReferenceKind`, `REFERENCE_KINDS` in `src/shared/api/types.ts`): `grapheme`, `word`, `sound`,
  `syllable`, `sentence`, in that canonical order (the API's; syllables and sentences since Git Issue #114). A reference
  node's "Can point at" (`builder/NodeEditor.tsx`) offers them in that order, at least one ticked. The client's
  decoders refuse any other kind in a definition, an outdated reference or a usage. UI text is not a kind.
- Import (`builder/ImportDialog.tsx`): a JSON file read in the browser (must be a JSON object), or "from the app URL",
  where the server fetches `content-schema.json` once (`POST …/schema/import`). The result opens in the builder;
  nothing is saved until the admin saves.
- **Proposal** (Git Issue #119): the page reads `GET …/schema/proposal` with the app (`schemas.proposal`, a 404 or a
  failed read is no proposal) and shows the "Proposed schema" note. "Open the proposal" runs the import path with the
  proposal (an import result, `source` `import-upload`); a save of that tree sends `importedFrom: {source:
  'import-upload'}` and then `DELETE …/schema/proposal?contentItemId=<the proposal's>` (`schemas.dismissProposal`), as
  does "Dismiss" after its confirmation. When a newer upload has replaced the proposal shown, the API answers 409
  `SCHEMA_PROPOSAL_REPLACED` (`proposalReplacedOf`) and drops nothing: the page reads the newer proposal, shows it and
  says so. A file import or a loaded revision ends the link to the proposal; the upload itself is never saved
  as a version by the web app.
- Versions list and one version (all roles). Activation (`versions/ActivationPanel.tsx`, admins): readiness
  (`GET …/versions/:n/readiness`) lists contents that lack a version; Activate is blocked while that list is not
  empty, and a 409 `ACTIVATION_BLOCKED` shows the server's list. Activation history: `GET …/schema/activations`.
- Schema error codes read in `src/shared/api/schemaErrors.ts`: `SCHEMA_DEFINITION_INVALID`,
  `SCHEMA_REVISION_CONFLICT`, `SCHEMA_VERSION_TAKEN`, `SCHEMA_VERSION_NOT_GREATER`, `SCHEMA_REVISION_UNKNOWN`,
  `CONTENT_VERSION_UNKNOWN`, `CONTENT_VERSION_MISSING`, `ACTIVATION_BLOCKED`, `REFERENCED`, `ENGINE_ALREADY_LINKED`,
  `SCHEMA_PROPOSAL_REPLACED` (Git Issue #119).
- **Proposal on the app page** (Git Issue #119): `AppDetailPage` reads `schemas.proposal` beside the app, again when the
  app's engine changes, and shows a read-only note to every role; admins get the link to the builder, where it is
  opened and saved. A failed read shows nothing.

### 20.3 Contents (R-24, R-56, R-57, R-62)

- `AppDetailPage` lists contents (`GET …/contents[?lang=]`, filter kept in `?lang=`), with the server's flags as
  badges. Launch opens `buildLaunchUrl(app.url, content.publicUrl)` in a new tab (`noopener,noreferrer`); it is
  disabled with a reason when the public status is `missing-version` or `not-resolved`.
- `ContentFormPage`: name, language and the document, edited as a generated form (rjsf, Ajv 2020-12, in its own lazy
  chunk) or as JSON. The document is validated in the browser against the schema revision being edited before it is
  sent; browser problems and the server's 422 issues are listed and shown on the form fields. A 413 says the server
  accepts at most 5 MB. A `PATCH` without `data` renames or changes language only; with changed data it sends
  `basedOnVersionId`.
- **CMS pickers** (`editor/cmsOptions.tsx`, `model/cmsSources.ts`): a string field marked `x-cms-source`
  (`grapheme`, `word`, `audio`, or a list) offers the content language's graphemes and words (loaded once per
  language), or for `audio` the public audio links of grapheme sounds and words that have one. Other text is accepted
  and marked "Not in CMS". Contributors see plain values.
- **Strict references** (`editor/CmsRefField.tsx`, `model/cmsRefs.ts`): an object marked `x-cms-ref` is one picker over
  the content language's items of its kinds, grouped "Graphemes", "Words", "Sounds", "Syllables", "Sentences" in the
  canonical order, writing `{ type, id }`. Syllables and sentences are labelled by their text (a sentence's gloss is
  not shown) and loaded with `GET /api/syllables?language=` and `GET /api/sentences?language=` only when a reference
  of the schema allows that kind, once per language with the graphemes and words. A chosen sound, word, syllable or
  sentence with a recording plays through the signed-in audio route. A stored reference the language lacks shows as
  "Unknown <kind> <id>". Outdated references are listed with the kind in words (`KIND_NAMES`). The pickers are
  disabled until the lists load; the form's one note (`CmsOptionsNote`) asks for a content language first, or says the
  CMS's items couldn't be loaded, with Retry, and adds that fields with suggestions accept any text meanwhile only when
  the form has `x-cms-source` fields.
- **Content versions** (`versions/`): switch between a content's live versions per schema version; "Create version
  for X" calls `POST …/versions/prepare` and edits the prepared copy until saved (with `schemaRevision` and
  `basedOnVersionId`) or discarded; version history (`GET …/versions`, one version read-only); Re-resolve
  (`POST …/resolve`, one content version per call) for editors.
- **Drafts** (R-56, Git Issue #120; `versions/DraftReview.tsx`, `model/drafts.ts`): a version an AI client wrote (an
  MCP tool or a bearer token) is a pending draft, never live or served. The client decodes `drafts` on a content and
  `draftStatus`, `reviewedBy`, `reviewedAt` and the `accepted` source on a version, defaulting them (`[]`, `null`)
  when an older API leaves them out. The content page notes the pending drafts with "View draft", which opens
  `?schemaRevision=<n>&draft=true` (`GET …/contents/:cid?draft=true`); there the form is read only and editors get
  Accept (`POST …/versions/:vid/accept`, then that revision's live version) and Discard (`…/discard`, after a
  confirmation). A 422 lists the problems; a 409 says the draft is no longer waiting, with Reload. After an accept or a
  discard the content's title takes the focus. The web app writes only with a session, so it never makes a draft
  itself. The contents table marks a content with a draft. A draft's history entry offers no "Create version from
  this": accepting is the only way the web app makes a draft live.
- **Proposed documents** (Git Issue #120): a document an AI client creates has only a draft and no content on the API
  (drafts live in their own table there, so an API rolled back to the previous release never sees one). The client
  decodes `proposed` (false from an older API) and `appContents.list(…, { proposed: true })` sends `proposed=true`;
  the contents table asks for them, marks each by its draft's source (`proposedMark`: "Proposed by an AI client", "Generated from another language’s version", or "Proposed" with no source, then ", waiting for review"; a language version makes them too) without a content's
  flags and links to its draft (`?schemaRevision=<n>&draft=true`; the plain read is 404). Accepting its draft makes it
  a content with the same id; after a discard the app's page opens. A proposal never blocks a person: when a person's
  document has taken its name, accepting it answers 409 and the banner says so and asks to discard it (the page tells
  the two 409s apart by listing the language's documents); "Reload" after another 409 shows its newer draft. Released
  together with the API, API first: the
  web app on `develop` never lists or opens a proposed document, but its version history shows a pending draft as
  "superseded" with "Create version from this".
- **Language versions** (R-57, Git Issue #55; `versions/LanguageVersionPanel.tsx`, `model/languageVersion.ts`):
  `appContents.createLanguageVersion(appId, contentId, { langCode, name?, schemaRevision?, dryRun?, choices? })` posts to
  `…/contents/:cid/language-version` with only the fields given and decodes `LanguageVersionResult` (`missing` items'
  `type` one of the five reference kinds, `missingByType` with every kind, `matched` the pairings with both texts and
  `chosen`, `needsChoice` with its candidates, `pendingDraft` (id, author, time, source) or null, `supersededDraftId`,
  `content` an `AppContent` or null); the version source `generated` is decoded. `choices` (`LanguageVersionChoice`: `type`, `sourceId`, `targetId`; Git
  Issue #170) names the target item for a source item, for every reference to it. On the content page, under the content's card,
  an editor on a content shown at a live version (not a draft, a prepared copy, a proposed document or a new content)
  picks a pickable language other than the content's and a name (`defaultVersionName`: the content's, the source
  language's name in it replaced by the chosen language's, until the editor types one); "Check the library" sends a
  dry run for the shown version's revision, and the result lists, one row per distinct item with its places folded
  (`missingRows`, `pairingRows`, `choiceRows`: by type, the counts of items and places complete, at most 50 rows but
  for `choiceRows`, which lists them all), what is missing, every pairing (`Pairings`, folded), the references that need
  a choice, each distinct item with a picker of its candidates (`choiceItems`, a repeated name numbered), and, from `pendingDraft`, the draft creating
  replaces; "Create draft", offered only when nothing is missing and every item that needs a choice has one, sends
  the checked request, kept with its result, without `dryRun` and with the `choices`
  and opens the stored draft (`draftPath`, the target document's id and the revision), passing the pairings in the
  navigation state, where the page shows them as "Pairings in this draft" for that draft only (they are not stored) and
  moves the focus to the content's title (`focusTitle`, as after a draft's review); once the
  panel is no longer shown (`onCreated`'s third argument), the page only shows the toast. Requests are numbered and a change
  of language or name takes a number too, so a check's answer (a refusal included) that is no longer the last is
  dropped and the new language can be checked at once; while a draft is created the fields are disabled, as its
  answer must be shown, and the pickers while any request runs. A check never carries the choices; its answer prunes them to those still offered
  (`keptChoices`), and a change of language empties them (Git Issue #170). A
  draft summary's `source` (decoded with `null` for an older API) names its author (`draftAuthor`): "written by an AI
  client with <email>’s token", "generated from another language’s version by <email>", or "written by <email>"; the
  history says "generated from another language’s version" for a `generated` draft.
- R-25 (public content reads) is served by the API; the app only builds launch addresses to it.

## 21. Publish, v2 (R-32, R-33, R-34)

`src/features/publish`, `PublishPage` at `/publish` (all roles; actions for editors).

- Loads, independently: `GET /api/revisions/live` (`live`, `running`), `GET /api/revisions/preview`, and the first
  history page (`GET /api/revisions?limit=20&offset=0`).
- **Publish** (editors): not shown until the live status is loaded; disabled while busy, while a publish is running
  (`running !== null`), or when the preview says `anythingToPublish: false` ("Nothing to publish"). A confirmation
  shows the preview's counts, then `POST /api/revisions`. The answer becomes the live revision at once, and live,
  preview and history are read again whatever the outcome.
- **Failures** (`src/shared/api/revisionErrors.ts`, `model/publishOutcome.ts`): `PUBLISH_RUNNING` (with who and
  when), `PUBLISH_TAKEN_OVER` (with whether files or the index were written), `MISSING_FILES` (the list),
  `NOTHING_TO_PUBLISH`, `V2_INVALID_FILE`, `STORAGE_UNAVAILABLE`, `PUBLISH_WRITE_FAILED`, `PUBLISH_INTERRUPTED`,
  `other`, `no-answer` and `unknown`. Each says whether app users' files changed (`unchanged`, `changed`, `unknown`).
  A `CDN_PURGE_FAILED` warning adds a note.
- **Preview** (R-33): per language and per app, with problems keeping apps out; "Refresh preview" reads it again.
- **History and rollback** (R-34): 20 revisions per page with "Show more" (offset paging, duplicates removed by
  number). After an action the history is read again with as many rows as were shown (up to 200). Editors see "Roll
  back to this" on published revisions other than the live one, and on the live one too, with the reason, once the
  history's newest revision has a higher number and is not published: that attempt may have left other files live (Git
  Issue #182, `laterAttempt` in `src/features/publish/model/rollbackOutcome.ts`). The API and the sample data accept
  that rollback, and refuse the live revision as `ROLLBACK_TARGET_LIVE` when it is the newest. The page first reads
  `GET /live` and the newest history row again, and asks nothing when either number changed (`changedMeanwhile`) or the page is gone; the
  API does not check the number the editor saw, so a publish after that check is not caught. A confirmation, then
  `POST /api/revisions/:n/rollback`. Rollback failures: `ROLLBACK_TARGET_NOT_PUBLISHED`, `ROLLBACK_TARGET_LIVE`,
  `NOT_FOUND` (404), plus the publish write codes. A banner shows when the live revision is a rollback.
- One action (publish or rollback) at a time, the check before a rollback included; a rollback also waits for the
  reload after the last action. The page does not poll a running publish; "Check again" reloads the
  live status and the history.
- The CDN purge and the 60-second cache time are server behaviour (PRD R-32; API DEVSPEC).

## 22. Tokens: MCP & developer tools (R-04, R-38)

`src/features/tokens`. `/tokens`, all roles.

- Loads own tokens (`GET /api/mcp-tokens`) and, for admins, all tokens (`?scope=all`).
- Create: name required (trimmed). Permission `edit` is offered only to editors; anyone else always sends `upload`.
  The full value is shown once in `TokenRevealDialog` with a Copy button ("Copied!" for 2 s); lists show
  `crmcp_…<last4>`.
- Revoke: confirmation, then `DELETE /api/mcp-tokens/:id` (the same endpoint for one's own and, for admins, anyone's).
- The page's description text names the MCP endpoint `/api/mcp` and `Authorization: Bearer <token>`.
- `McpToken` carries `expiresAt` (contract: required); the decoder reads it and the mock sets it 90 days after
  creation (`tokenExpiry`, `mock/db.ts`). The page does not show it yet.

## 23. Users (R-03)

`src/features/users`. `/users`, admins only.

- `GET /api/users?status=all` (every user, active and deactivated, by email; Git Issue #117); add with email, note and role (`POST /api/users`); change role in place
  (`PATCH /api/users/:email`, the row is replaced with the answer; on failure the select snaps back); deactivate with
  a confirmation (`DELETE /api/users/:email`). Users are addressed by email.
- Roles are shown in words by `roleLabel` (`src/features/auth/model/permissions.ts`): "Admin", "User", "Contributor",
  here and on the sidebar's account card; the values sent stay `admin`, `user`, `contributor`.
- Every `AllowedUser` carries the stable `id` and `createdAt` of the contract's `User` (v0.4.0); the decoder refuses an
  answer without them. Rows are keyed by `id`; the page does not show it (`specs/047-user-deactivation`).
- Every `AllowedUser` also carries `status` (`active` or `deactivated`) and `deactivatedAt` (null while active) from
  the contract's `User` (Git Issue #117, `specs/117-users-status`). An API from before #117 leaves both out and ignores
  `status=all`: the decoder then reads the user as `active` with no time, so the page lists the active users as before.
  An unknown `status` is refused.
- Removing a user deactivates them (API spec 037-user-ids): they can no longer sign in, but the account and its id
  stay, and they stay in the list as "Deactivated" with the time (Git Issue #117). A deactivated row shows its role as
  text and a "Reactivate" button, which asks for confirmation (the shared confirm dialog, not destructive; George's
  decision, 16 Dec 2026) and then calls `users.add` with the row's email, role and note: the API (and the mock)
  bring back the same account. A reactivation is a re-add, so the API (and the mock) set `addedBy` to the reactivating
  admin, reset `createdAt` to the time of the reactivation and clear `deactivatedAt`. Adding the email through "Add user" still does the same with the form's role and note;
  adding an active email answers 409, shown as a toast. The "Add user" card says deactivated users stay listed.
  A Reactivate answered 409, or a Deactivate answered 404, means another admin changed the user since the list loaded:
  the error shows and the list reloads, so the row shows the current status. Other failures do not reload (a failed
  reload would replace the table). The deactivation time is rendered only when `deactivatedAt` is set.
- The mock follows the same rules: `db.users` is the allowlist (active users, read by sign-in), deactivated users move
  to `db.removedUsers` with `status: 'deactivated'` and the time, `list()` answers both by email, the seed has one
  deactivated user (`former@partner.org`), a re-add restores the old id as `active`, and unknown or deactivated emails answer 404 (an admin removing
  themselves, or changing their own role away from admin, 400).
- The signed-in admin's own row shows the role as text and "You" instead of the select and "Deactivate". One add, and
  one deactivation or reactivation, at a time (ref guards; "Add user" is `aria-disabled` while adding; once a
  deactivation or a reactivation is confirmed, its button reads "Deactivating…" or "Reactivating…" and every row
  action is `aria-disabled` until the list has reloaded: the handlers await `reload()`). A list reload that never
  answers keeps the row actions disabled until the page is left, as the HTTP client has no timeout. After an add the form resets
  (role `user`); after a deactivation or a reactivation, once the list has reloaded, focus returns to that row's action
  button (kept in a ref map by email), once per change (a ref keeps the change already focused, so a later load after
  "Try again" leaves focus alone) and only if focus is on the body or that row's own button (an admin who moved on,
  for example to "Add user", keeps their place); a cancelled confirmation returns focus to the opener (the dialog restores it).
- Reviewers (Git Issue #61, R-59): this page is the one place they are let in. "Add user" shows `LanguageChoice` (every
  language as a checkbox) for a reviewer role and sends `reviewLanguages` only then; a reviewer's row opens
  `ReviewLanguagesDialog`, which sends `PATCH { reviewLanguages, expectedRole, expectedReviewLanguages }`, the last two as the dialog opened (409 when either is another now); a reactivation sends the row's languages back. The
  decoder reads a missing `reviewLanguages` as none (an API from before #61). The seed holds no reviewer. The reviewer
  roles are offered only with `canAddReviewers` (section 10), plus the role a row already has; the API's 400 shows as any
  failure does. The dialog reads the languages again before it saves and leaves out codes that are gone. `confirmRole` asks
  before a change between staff and reviewer, both ways.
- Every change of a user sends `expectedRole`, the role the page showed: `AllowedUserPatch` requires it, as the API does
  (400 without it, Git Issue #183), and the API answers 409 when the user has another (Git Issue #61). After any failed role change, and after a 404 or 409 on the languages, the list loads again.
- After that 404 or 409, `saveLanguages` hands the open dialog the reloaded reviewer (Git Issue #181). The dialog starts
  its ticks again from any new `user` object, and asks for the languages again only when the reviewer's differ
  (`LanguageChoice` is keyed on them). A row whose role or languages are no longer those the dialog opened with goes the
  same way without sending the update; the lists are still read. With no active reviewer in the answer, or no answer, the page shows a toast, closes the
  dialog and asks for the focus as after a deactivation (`setChanged`). Once the dialog was cancelled out of (`onSave`'s
  `isOpen`), the error is passed on as it came: the API's or, when "Cancel" was pressed while the languages were read and the row
  was already out of date, the page's own "This reviewer was changed meanwhile."; with no active reviewer in the answer, `setChanged` takes the
  focus that was lost with "Change languages" to the row's action button. `ReviewLanguagesDialog` calls `onClose` or shows an
  error only while it is mounted, and otherwise shows a toast. `languagesOf` is a copy of the row's user made at each
  opening, so a save left over from an earlier opening never changes the dialog open now.
- `AllowedUser` and `users.update` have no `autoAddManifest` (spec 044); the API dropped the field too (Git Issue
  #45).

### 23.1 Audit log (R-54)

`src/features/audit-log` (Git Issue #171). `/audit-log`, admins only, one read (`auditLog.list`, API DEVSPEC section 40).

- `model/auditParams.ts` keeps the view in the address. `queryOf` turns it into the request: `actor` is the person's
  user id; `from` is the first day's local start and `to` the start of the day after the last, as the API's `to` is
  exclusive. `isDay` takes a day that exists, from 2000 to 2100, so a year half typed sends nothing (`AuditFilterBar`'s
  day field keeps the text, reports whole days only and shows the day in use again on blur) and no address asks for a
  time the API refuses. `parseView` reads a `record` outside `AUDIT_RECORD_TYPES` (`shared/api`, checked against the
  contract snapshot), or a `person` over 200 characters, as unset, as the API answers 400 to them. A first day after the
  last sends no request.
- `model/entryText.ts` holds the words. `RECORD_TYPES` labels each of `AUDIT_RECORD_TYPES`: a kind the API adds is added
  to both for the filter, and until then its entries show by the API's name.
- `AuditChange.access` (Git Issue #178, API DEVSPEC section 40.3) is `{ before, after }`, each `{ role, reviewLanguages }` or
  null, and null when the change altered no one's access. The decoder reads a missing field, from an older API, or
  one whose shape is wrong, as null, so that one entry never hides the page of the log, and keeps `role` as text, as it does an entry's `kind`: a fallback would name a role the person never had. `accessText`
  compares the sides (languages as sets) and `heldText` words one side, both in `entryText.ts`; `AccessFacts`, in
  `AuditEntryDetail.tsx`, gives them `roleLabel`'s names and the languages' from `languages.list()`, read only when an entry
  that holds a language is opened. Codes show until it answers, and no error when it fails.
- The page's "Person" is the API's `actor`, who made a change. No view asks for the entries about one record (the API's
  `record` filter). One about a person must ask by their id without `recordType=user`: a language's delete that took the
  language from them is an entry of type `language` with their id among its `records`.
- The API has no route for one entry, and the list sends whole entries, so the panel shows the one on the page.
- `AuditEntry.people` (Git Issue #200) is `{ userId, email }` for the records that are people, looked up by the API as it
  reads; the HTTP decoder gives none for an API from before it, and the mock works it out from its users, removed ones
  included. The panel shows the emails; `records` keeps the ids.
- `AuditLogPage` keeps what a person has just opened (`OpenRequest`): the panel moves focus to the heading after a
  keyboard pick and scrolls it into view when the panel is stacked under the list, and then uses the pick up
  (`onShown`), so an entry the address opens, Back and Forward included, does neither. While a page loads, an entry not
  among the rows still on screen shows as loading, and those rows open nothing (`AuditTable`'s `loading`; Git Issue
  #181): they may belong to another page or other filters than the address's, so an entry picked there would not be among
  the ones that arrive. Closing finds the row's button by `data-audit-entry`; the buttons
  that go away once pressed move focus to the filter group first.
- The previous page stays, marked busy, while the next loads; the page number shown is worked out from the answer's
  `offset` (`pageAt`). The people come from `users.list()`; its failure leaves the entries usable.
- The mock serves sample entries (`mock/seedAuditLog.ts`) with the API's filters, and 400 for a kind of record the API
  does not take. Of the mock's writes only the changes of people add entries (`recordUserChange` in `mock/curation.ts`, Git
  Issue #178): the person's id, never their email, and the access by the API's rules.

## 24. Delivery status, old model (R-37)

Removed by spec 044: the delivery banner, its provider and the `publish` client namespace are gone.

## 25. Manifests, old model (R-36)

Removed by spec 044: the old model's `manifests` feature folder and client namespace are gone. `/manifests` is now
the Manifests pages of R-52 and R-53 (section 7.4).

## 26. Old model and v2 at a glance

| Area | Old model (removed from the web app by spec 044) | v2 (current) |
|---|---|---|
| Making content live | Channels (`development`, `production`), promote and demote: removed | The versions each language manifest pins go live at the next Publish (API #121): Manifests moves a pin, Content versions names the manifests that pin each version, an upload changes no manifest (Git Issue #148) |
| What a language shows | Curated manifests: removed (section 25) | Language app lists with overrides (section 12.4) |
| Publishing | Delivery status banner and rebuild or publish requests: removed (section 24) | Publish page with preview, revisions, history and rollback (`/api/revisions`, section 21) |
| Leftover terms | None on screen. The API still answers a language's `gamesInProduction` and `gamesInDevelopment` until part 2 of Git Issue #45; the web reads them only when an older API sends no `games` (section 12.3), a fallback that part 2 removes | |

## 27. Mock data layer (development and tests)

`src/shared/api/mock/` implements the whole `CmsApi` in memory from a seed (`seed.ts`, `seedApps.ts`, fixtures in
`mock/fixtures/`), including schema checks and versioning (`mock/schema/`), revisions, language apps and usages.
`MockRuntime.call` refuses a reviewer (403) on every access but `reviewer`, `asset-reviewer` and `game-reviewer`, and staff
on those (Git Issue #61). `db.reviewersEnabled` stands for the API's `REVIEWERS_ENABLED`; it is on in the mock, so the
reviewer roles and the review assignments can be seen and tested, while the server's default is off. Off, the session gives
neither permission and every `reviewAssignments` call is a 404 (Git Issue #62). The mock's
review reads use the API's text order and, for games, the live revision (`MockRevisionApp.itemIds` gives the versions), and a role change or a language delete cleans up as the API's
does. Data resets on reload. In development the mock delays each call by 250 ms and `window.cmsMock` offers:
`failNext(message)`, `failNextNetwork()`, `setOffline(bool)`, `expireSession()`,
`setProvider('mock' | 'firebase')` (then reload), `nextGoogleSignIn({ email } | { failure })` and `reset()`.
A deployed mock-mode build keeps the role picker whatever the tab's storage says. Launch and public audio links in
mock mode point at `VITE_API_BASE_URL`; the mock serves nothing there. The mock's rules follow the API contract as the
specs describe it; the API DEVSPEC is authoritative where they differ. UI text (`mock/uiTexts.ts`) follows the
API's spec 043; the mock's library snapshots leave UI text out. The activity library (`mock/activityLibrary.ts`)
is built from the mock's engine slugs, engines, cores and uploads, with the lists in force and the app check handed
to it by the requirements mock (which keeps them) and the app from the language-app list; its engines answer user type
`child`, and it knows no pack sizes or file counts. The mock still keeps each content item's old channel internally,
for the languages' counts and the seed's revisions, but has no old-model manifests, delivery state or promote/demote
(spec 044). Media drafts (Git Issue #83) are kept in `db.mediaDrafts`, apart from the files the assets serve, with one seeded
pending recording of the word "map" (which has no recording), so a person sees the review section; the asset detail
lists the pending ones newest first; `library.acceptMediaDraft` (editors) points the word, syllable, sentence, letter
picture or sound at the draft's file and marks it `accepted` with the reviewer and time, 404 when the draft or its
asset is gone, 409 when it is not pending; `discardMediaDraft` marks it `discarded`. Recordings (Git Issue #39,
`mock/audioVersions.ts`) are kept in `db.audioVersions`: an upload or an accepted recording is its item's or sound's next
version, a served recording nothing recorded becomes one first with its uploader and time null, the served one is the one
holding the item's own file, none is ever removed, their language cannot be deleted (409), and a contributor reads `uploadedBy` null.
Reviews (Git Issue #40, `mock/reviews.ts`) are kept in `db.reviews` and only added to; one that names another `contentMarker` than its item's now is a 409; the letters a, b, c and d are seeded in
different states, a contributor reads `createdBy` null, and `changedSince` compares the fields of the API's review
marker for each type (text, gloss, a letter's picture and sounds, a word's segments, and the pronunciation of its phonemes; not tags, notes or recordings). Uploads are for editors (403 for a
contributor's session, as on the API; the mock has no tokens). The mock opens no ZIP: an engine upload answers `schema: {outcome:'none'}` and `requirements` none, a book upload
`schema: null`. Schema proposals (Git Issue #119) are kept in `db.schemaProposals`, one per app, seeded for Feed The
Monster (revision 1's definition at 2.2.0); `schemas.proposal` checks it against the latest version when read and
answers null without one, or when the app's engine is not the proposal's (unlinked or re-linked), or for an unknown app (as the HTTP client reads the API's 404); `dismissProposal` is for
admins, 404 when none, and 409 `SCHEMA_PROPOSAL_REPLACED` (`details.contentItemId`) when the upload named is not the
stored proposal's, as the API answers.
Provenance (Git Issue #58, R-66): a Publish takes or reuses each sent language's snapshot (`provenanceOf` in
`mock/library.ts`) and keeps its items' fingerprints and review states in `db.revisions.provenance`, a rollback copies its
target's, and an upload keeps the uploader's role and a stand-in checksum. The seed's versions and revisions have none
("not recorded"). The mock counts every library item as used; the API only those the language's games use.
Game manifests (`mock/gameManifests.ts`, Git Issue #123) are made on first read, one language manifest per language
from its language apps (by `system`, version 1); `list`, `get`, `addEntry`, `removeEntry` and `pin` follow the API
DEVSPEC section 39 (`MANIFEST_CHANGED`, `ENTRY_EXISTS`, `UNKNOWN_VERSION`, `PIN_WRONG_SLOT`, `NO_LANGUAGE_PACK`).
Deleting a content item a made manifest pins is refused with 409 `VERSION_IS_PINNED`. Git Issue #148: each content
item carries `pinnedBy`, the manifests already made that pin it (`manifestsPinning` in `mock/db.ts`, in the list's
order, `byManifestListOrder`); the inventory read and each upload make the language manifests first, as the API's
start-up step has made them, so a new upload is never pinned. Git Issue #124: the mock's
Apps tab (`mock/languageApps.ts`) is a view of the language manifest and writes it, as the API's does: the games in
position order (`order` = position), then the games with a lang pack it does not list as `removed` (default title,
`order` null, by title then key, from `automaticLanguageApps` with no override rows), with `manifest`; a write raises
the version and names who made it (none when nothing changes); on, off or reset of a game not listed adds it at the
end with its default title and the newest version of each part; a key not in the list, or a title on a removed app,
is 404. The old override rows (`db.languageAppOverrides`) are read only by the change-over that makes the language
manifests. Home and the activity library read the same list. The manifests carry no asset checks. Git Issue #122: each manifest has a `state`; the first read
makes the language manifests with the states of `db.manifestChangeOver` (seed: Haitian Creole QA, Hindi and Zulu
Development, the others Production), later ones and new manifests in Development (`languageManifestState` in
`mock/db.ts` reads a language manifest's state before it is made). `promote` and `demote` check the state, the
version, the cross-check of the games that would ship (`CROSS_CHECK_FAILED`, `details.games`) and `NOTHING_TO_PROMOTE`
in the API's order, and answer without the per-game checks (`check: null`) as the API does; every change of a manifest in QA, and an Apps tab change of a language whose manifest is in QA, is
409 `MANIFEST_IN_QA`. The mock's Publish ships what the API's does since its #121 (Git Issue #148): each Active
language's language manifest's games that ship (on, no problem; `shippingGames`), with the versions they pin, which
become the live versions (`VERSION_IS_LIVE`); the preview follows the same rule, with the API's app ids
(`<engine>:<book>::<lang>` for a book game). It skips an active language whose language manifest is in Development
(drop reason `manifest-in-development`) and makes each language manifest it ships from QA Production. The Home
summary (`mock/home.ts`) is built in one call from the mock's languages, library counts (`libraryCounts`), UI text
audit (`uiTextAudit`), language apps, the requirements mock's app checks and revisions (`liveOf`, `previewOf`), by
the API DEVSPEC section 38's rules; the mock never fails a part, so `failed` is empty and `pendingError` null. Its checks come from the requirements
lists' app check. The mock's language asset set (`requirements.languageAssets`, CLT-130) is the API's: that check for
each game of the language manifest that ships, the language's library items that live content points at (the
library's `usedBy=any`; by key, with the bytes of their stored files, which the estimate adds up) and `published` for an
active language with a game that ships; as the mock's check matches no library item, no item comes from the apps'
rules.
Syllable and sentence references follow the API's spec 114: the compiler appends `cms-syllable` and `cms-sentence`
after `cms-grapheme-sound` (`mock/schema/cmsDefs.ts`, pinned by `specs/114-reference-kinds/contracts/`), a reference
resolves to `{ type, id, text, audioUrl }` with a `/api/public/{syllables,sentences}/:id/audio` URL, usages
(`mock/usages.ts`) list them for the per-item routes and the library's "Used by", and a referenced one's delete is
refused with 409 `REFERENCED`. The mock words that refusal as the API does for every kind ("This <kind> is used by N
content(s); see its usages") and a reference's `REFERENCE_TYPES_INVALID` problems with the API's two messages (no
kind, a kind listed twice).
Drafts follow the API's Git Issue #120 rules (`mock/contentVersions.ts`): drafts are kept apart from the versions
(`db.contentDrafts`, with a `status`), so they are never live or served, never count for a schema version's contents
and never block an activation; a content lists its pending drafts and is never shown by one by default;
`get(…, { draft: true })` reads the pending draft of a revision (default the active one, else 404); the versions list
merges drafts in by time; accept checks and resolves the draft again (422, nothing changes) and stores a live version
`source: accepted` based on it; accept and discard answer 409 `CONFLICT` for a version or a reviewed draft. A proposed
document is drafts with an `appId`, `name` and `langCode` and no content record: listed only with `proposed`, read
only as its draft, counted nowhere, made a content (same id) by accepting its draft (409 `CONFLICT`, nothing changed,
when a content of its language has its name), and gone after a discard, a delete or its app's delete. The mock has no bearer caller, so the API's 403s and superseding have no counterpart; the seed holds, as a
token's writes would be stored, a pending draft and a proposed document in each of two apps: on Feed The Monster (the
sample data's app) a draft of "English – starter levels" for its active revision and "Swahili – proposed by AI"; in
the references preview "English – waiting for 3.0.0"'s draft and "English – proposed by AI". `seedWithoutFtmDrafts()`
gives the seed without Feed The Monster's two, and tests add others to `controls.db`.
A language version follows the API's Git Issue #55 rules (`mock/languageVersion.ts`): the source must be a content
(a proposed document is 404) of a versioned app, the target language must exist and differ (400); the source's live
version for the revision (default active; none: 409 `CONTENT_VERSION_MISSING`) is copied and each reference
(`collectReferences`) is filled with the target language's item of the same type whose library key (`assetKey`) has
the same slug, a sound with the target sound of the same-key letter and same-key phoneme (a phoneme's key comes from
its label; the letter and the phoneme both of the source language, and of the target one), as the API's review rules:
a key with a collision suffix (`-2`, `-3`, …) on either side, or a slug several target items share, is not matched
but listed in `needsChoice` with its candidates, and a deleted item is gone, so it never matches. Every filled
reference is listed in `matched`. Anything missing is listed (`label`: the source item's text, a sound
`<letter> /<phoneme>/` with the phoneme's own slashes stripped, null for a source item that is gone) and nothing is
stored; every answer names the target's draft waiting for review (`pendingDraft`) and a create the one it replaced
(`supersededDraftId`); a dry run checks and resolves the filled document (422) and stores
nothing; otherwise a pending draft, `source: generated`, is written (`writeDraft` in `mock/contentVersions.ts`) on the
app's content of that name in the target language (based on its live version for the revision), else on the pending
proposed document of that name there (the same id, its earlier draft superseded), else on a new proposed document.
A choice (`choices`, Git Issue #170) comes before the match and is taken as given (`chosen`, with the target's text, or
null when the target library has no such item), so a wrong one is refused with the filled document (422); one that names
no reference is ignored. The references preview's seed holds Hindi (the letters a, c, m, n, p and t, their
phonemes with the English labels, and their sounds) and Haitian Creole (the same without c), so a check of
"English – ready for 3.0.0" at revision 2 is ready in Hindi and lists the letter c and its sound as missing in
Haitian Creole.

## 28. Error handling (R-41, R-46)

| Failure | What the app does | Where |
|---|---|---|
| Session check gets no answer, a 5xx, 403, 429 or a malformed answer | Full-page "server unavailable" screen with a reason and Retry (never the sign-in page) | `features/auth` (section 5) |
| A call ends the session (401) | Back to `/sign-in` with "Your session has expired", returning to the same page for the same person | section 5.1 |
| A section throws while rendering | Error inside the page frame with **Try again**; header and navigation keep working; any navigation clears it | `src/app/pages/RouteErrorBoundary.tsx` (`variant="section"`) |
| A section's code cannot be downloaded | Same frame, **Reload page** only (a failed `import()` stays failed until reload). Detected by message patterns for Chromium, Firefox, Safari, Vite and `ChunkLoadError` | `src/app/pages/routeError.ts` |
| Failure outside any section (layout, guards, sign-in) | Full-page message | `RouteErrorBoundary` (`variant="page"`) |
| The confirmation dialog's code cannot be downloaded | A message asking for a reload, in its place | `src/shared/ui/confirm.tsx` |
| A page's data fails to load | `LoadFailure` with the message and a retry (`reload()`; "Trying again…" until it settles, then focus to `#main-content` or the h1, without scrolling, if it was on the button and not inside a dialog or alert dialog; a page with several loads returns their `Promise.all`) | `src/shared/ui/load-failure.tsx` |
| A write fails | Error toast or inline message with the API's message, request id when present, and "Try again in N s" for 429 and in-progress 409 | `errorMessage`, transport (section 8.3) |
| Optimistic change fails | The screen goes back to the last server answer and says it was undone | section 12.4 |
| Sign-out fails | Error toast; the person stays signed in | `src/app/layout/AppLayout.tsx` |
| The data layer fails to load at start-up | `StartupFailure` replaces "Loading the CMS…": "The CMS couldn't be loaded", the reason, "Reload page" | `src/app/boot.tsx`, `src/app/pages/RouteErrorPage.tsx` |
| Leaving a page with unsaved edits | "Discard your changes?" first (section 28.1) | `src/shared/ui/unsaved-changes.tsx` |

Only an `Error`'s message is shown from a render failure; anything else thrown gets "Something went wrong".

### 28.1 Unsaved edits

`UnsavedChangesProvider` (mounted by the signed-in shell inside `ConfirmProvider`) holds the page that has unsaved
edits; pages declare them with `useUnsavedChanges(dirty, description)` (schema builder, requirements builder).
While dirty: `beforeunload` is prevented; `NavItemLink` (sidebar and drawer) asks through `useLeaveGuard()` before a
link to another address and, on Discard, navigates itself; a modified (Ctrl, Cmd, Shift, Alt) or non-primary click is
left to the browser. Routing is declarative, so `useBlocker` (data router only)
is not available: Back is guarded by pushing a copy of the current history entry marked `cmsUnsaved` (same URL and
router state, so nothing re-mounts); when the current entry is already marked (after a reload, which keeps
`history.state`, or after Forward onto a leftover one) it is reused instead. Every `popstate` off it pushes the marked
entry again before asking. Cancel keeps it; Discard drops the `beforeunload` warning and goes back past both entries
(`history.go(-2)`); if the page is still mounted at the same address a moment later (`NO_POP_MS`), it goes to the home
page instead (the tab's first entry, or an entry of the same page). Known limit: pressing Back again while the question
is open is held only where the browser honours an entry pushed during `popstate`; jsdom does, but real browsers were
not tested, and Chrome's history-manipulation intervention may skip such an entry without a user gesture, so the
second Back can leave the page. When the
edits are saved the marked entry is dropped with `history.back()`. A page that leaves after saving uses
`useLeaveGuard().go(to)`, which replaces the marked entry instead of pushing past it, so one Back returns to the
editor; the sidebar leaves the same way.

## 29. Accessibility rules enforced in code (R-46)

- `src/app/a11y.<role>.spec.tsx` (one file each for `contributor`, `user` and `admin`, sharing `src/test/a11y.tsx`, so Jest runs them side by side) run axe (`jest-axe`) on 31 URLs for each role (Language assets, Requirement versions and a language's check with no versions among them); the other checks are in three files that run side by side too (Git Issue #172): `src/app/a11y.forms.spec.tsx` on the editor forms (the requirements editor among them), a content and the language selects' names, `src/app/a11y.library.spec.tsx` on the language library's panel and dialogs, and `src/app/a11y.spec.tsx` on Users for one role, the start-up, sign-in (each Google
  state), server-unavailable, not-found and error screens, the navigation drawer, and dialogs while open (version
  notes, confirmations, token reveal, game preview). Zero violations required. jsdom cannot paint, so
  axe's color rules are skipped and `src/app/theme.spec.tsx` checks contrast instead (WCAG AA, light and dark).
- `src/app/focus.spec.tsx` checks a visible focus style on every keyboard stop.
- Code conventions visible across features: busy buttons keep focus (`aria-disabled`); results and progress are
  announced in `role="status"` regions; errors use `role="alert"`; focus is moved deliberately after list changes,
  deletes and dialogs; a skip link targets `#main-content` (`src/app/layout/SkipLink.tsx`); the drawer is a labelled
  modal dialog; reordering has keyboard buttons besides drag and drop; the language picker is a native `<select>`.
- Text for screen readers only has one style, `VISUALLY_HIDDEN` (`src/shared/ui/visually-hidden.ts`): 1 px by 1 px,
  clipped, as strings, since a number from 0 to 1 in `sx` is a fraction and `1` made it as wide as the page.
  `VisuallyHidden`, a dialog's hidden description and the library's detail-panel status use it. The shared table's
  scroll box is positioned, so such text in a column it scrolls sideways stays inside it. The confirmation
  (`confirm-dialog.tsx`) is described by its description only when it has one. (Git Issue #150)
- The theme follows the operating system's light or dark setting until the person picks one in the top bar's
  "Appearance" select (section 7.2); it is one native `<select>` with a visible label. One focus ring, 2px in
  `primary.main` at offset 2, on every keyboard stop, the menu included.

## 30. Build, CI and deploy

### 30.1 Scripts

| Command | Does |
|---|---|
| `npm run dev` | Vite dev server on 5712 with the `/api` and `/health` proxy |
| `npm run build` | `tsc -b && vite build` (writes `dist/`, including `prefetch.json`) |
| `npm run verify` | lint → typecheck → test with coverage → build → size (the five gates: CI's `verify` job, the branch's one full run; locally in the release check and in full local mode; each commit runs fast mode, TESTSPEC section 6) |
| `npm run size` | `scripts/initial-js.mjs 150` (section 3.4) |
| `npm run smoke:prod` | Mock-mode build, `vite preview` on 4179, headless Edge or Chrome: `/sign-in` heading, sign in as admin, Home loads, no uncaught errors. Not part of `verify` |
| `npm run specs:stamp`, `specs:check` | `scripts/specs.mjs` (section 30.4) |
| `npm test`, `test:watch`, `test:coverage` | Jest over `*.spec.ts(x)`. `test:coverage` (what `verify` runs) fails below 80% statements, branches, functions or lines; spec files and test helpers (`src/test/`, any `test/` folder, `testHosts.tsx`) are not counted |

### 30.2 CI (`.github/workflows/ci.yml`)

On pull requests into `main` or `develop` and pushes to `main`; workflow permissions `{}`; Node `22.23.3`. A pull request
into `develop` runs the same checks as one into `main`. The four checks must be green before a merge into `main` or
`develop` (constitution, "CI on every pull request"; Git Issue #38), and CI is the branch's one full run (Git Issue #143); GitHub does not enforce it on either branch today. No image is published and no deploy is
requested from a pull request or from `develop`.

| Job | Runs | When |
|---|---|---|
| `verify` | `npm ci`, `npm run specs:check` (section 30.4), `npm run verify` | always (required) |
| `ci-scripts` | `bash -n` and shellcheck on `scripts/ci/*.sh`, `scripts/ci/test-ci.sh`, `build.sh test` and `build.sh prod` | always (required) |
| `workflows` | actionlint, zizmor | always (required) |
| `image` | `docker build --build-arg BUILD_MODE=cms-test`, not pushed | always (required) |
| `publish-image` | `scripts/ci/publish-image.sh`: build and push `web:<sha>` once, record the digest; keyless login to Google Cloud as the registry-writer service account | push to `main`, Environment `test` |
| `request-test-deploy` | `scripts/ci/request-test-deploy.sh`: opens a pull request on the infra repo pinning the image; its merge deploys test | push to `main`, after `publish-image`, Environment `test`, one at a time |

`.github/workflows/dev.yml` is a manual placeholder that prints an error and exits 1. Prod has no workflow.

### 30.3 The web image

`Dockerfile`: build stage `node:22.23.3-alpine` (pinned by digest) runs `npm ci` and
`npm run build -- --mode "$BUILD_MODE"` (default `cms-test`); runtime `caddy:2.11.7-alpine` (pinned by digest),
user `10001`, HTTP on `:8080`, health check `GET /healthz`, no runtime settings, the `cap_net_bind_service` file
capability removed. `docker/web/Caddyfile` serves:

| Request | Answer |
|---|---|
| Any app route | `index.html`, `Cache-Control: no-cache` (SPA fallback, with or without trailing slash) |
| Existing `/assets/*` | `public, max-age=31536000, immutable` |
| Missing `/assets/*` | 404, `no-store` |
| `/api`, `/api/*` | 404, `no-store` (the edge must route these to the API) |
| `/healthz` | `200 ok`, `no-store` |
| Every answer | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, a `Permissions-Policy` that gives the microphone to the site's own origin only (`microphone=(self)`, for the recording worklist; a previewed game's sandboxed frame has an origin of its own) and denies camera, geolocation, payment and USB; no `Server` header; gzip or zstd |

On the test VM an edge Caddy terminates TLS, sends `/api/*` to the API container and everything else to the web
container, so the app and the API share one origin (session cookie first-party, no CORS, previews framable under
`frame-ancestors 'self'`). The prod build file still names a separate API origin; prod is not deployed.
`docs/deploy.md` is the operator guide.

### 30.4 Spec documents' numbers (Git Issue #137)

A branch does not edit a living document's `**Status:**` version, `**Last updated:**` date, `**Trace targets:**`,
change log, the TESTSPEC's section 3 counts or its section 7. It writes its change-log lines as fragments in
`docs/specs/changes/` (`<issue>-<prd|devspec|uispec|testspec>.md`, lines `- <author> — <sentence>.`; a section 7
entry `<issue>-testspec-7.md`, `**<title>.** <text>`; format in that folder's `README.md`). `scripts/specs.mjs` runs,
by Node's type stripping, `src/build/specDocs.ts` (the engine, no imports, the API's `specs` engine without its
scenario tables) with this repository's settings in `src/build/specDocsConfig.ts`:

- **`npm run specs:stamp`**, in the branch's last commit after merging `develop`: each document with fragments gets
  the next minor version, today's date in UTC (`--date` to set it), the fragments' lines in its change log and its
  section 7 entries at the top of section 7, dated, and its trace targets cite the documents' current versions. A
  document with no fragment is not changed, so its trace targets can cite an older version of a stamped document until
  its own next stamp; that lag is accepted (a stamp never edits a document without a change-log line); the TESTSPEC's section 3 table is rewritten from the files git tracks; the fragments are removed. It takes only the fragments of the
  issue the branch name starts with and refuses others unless `--all`; `--dry-run` prints the changes.
- **`npm run specs:check`**: fails on a malformed fragment, on section 3 counts that differ from the code (unless a
  TESTSPEC fragment is pending), with `--base <ref>` and a fragment on the branch on a Status line or change log edited
  by hand, and with `--require-stamped` on any fragment left. CI's `verify` passes `--base` the pull request's base,
  and `--require-stamped` into `main` and on a push to `main`.
- **What it counts** (section 3 of the TESTSPEC): per layer, the tracked `*.spec.ts(x)` files and their `it(`/`test(`
  blocks (`it.each`/`test.each` counted once each, as written), the Total, and the number of `.each` blocks. The mock
  layer's file count in its Where cell is computed too. The per-section counts (sections 8 onwards) stay by hand: their
  cells carry notes and inline counts no pattern can read.
- It reads what git's index holds (`git ls-files`, `git cat-file`), not the working tree: an edit not added, or an
  untracked fragment, changes neither a check nor a stamp, and the stamp refuses a document or a fragment whose working copy
  differs from the index (it would overwrite the edit, or remove a fragment whose latest text was never added).
- Git is needed (`git ls-files`, `git cat-file`, `git show` for the base); without it, or when git sees no repository (a worktree's `.git` outside
  a container's mount), the script says how to fix it (`env.README.md` section 5).

## 31. Out of scope

- Server rules: validation, permissions, error codes, publish and rollback logic, CDN purge, storage, MCP, OAuth,
  rate limits. See the API repo's `docs/specs/DEVSPEC.md`.
- Screens, states and wording: `UISPEC.md`. Test inventory and pass counts: `TESTSPEC.md`.
- Not built in the web app at this sha: bulk library import (R-15, MCP only), removing superseded versions (part of
  R-19, by decision (#78, 2026-12-28)), listing past library snapshots (part of R-14, until after cutover, by
  decision (#78, 2026-12-28)), the MCP OAuth connector (R-39) and the developer spec (R-40).
- No offline support, service worker, internationalisation of the UI, analytics or telemetry. The UI is English only.
- No learner data (R-43).

## 32. Change log

- 2026-12-07 — george dzavashvili — First draft, describing the code on `main` at `4614e2f`.
- 2026-12-09 — george dzavashvili — Commands table: `verify` before every commit now names fast mode as the exception.
- 2026-12-10 — Bernhard Cena — UI text (Git Issue #43): route `/ui-text`, menu item, section 13.1, the `uiTexts`
  calls, the transport's `text()`, the mock.
- 2026-12-11 — George Dzavashvili — Users (Git Issue #47): the stable user id in `AllowedUser`, "Deactivate" instead of
  "Remove", re-adding brings back the same account, and the mock's deactivation rules.
- 2026-12-11 — George Dzavashvili — The old publishing model's web code is gone (spec 044, Git Issue #44): no delivery banner, Manifests pages, channel, promote/demote, `publish` or `manifests` namespace, auto-add manifest or client memory; sections 24 and 25 keep their headings only.
- 2026-12-11 — George Dzavashvili — Test gates (spec 076, Git Issue #76): `verify` runs the tests with an 80% coverage floor, the `shared/` and `model/` import rules are enforced and the three hooks moved to `components/`, the contract fixtures are checked against the v0.4.0 schemas.
- 2026-12-11 — George Dzavashvili — Activity library (Git Issue #46): route `/activity-library`, menu item, section 17.1, the
  `activityLibrary` calls and namespace count, the mock.
- 2026-12-11 — George Dzavashvili — Merge of the activity library (Git Issue #46) with specs 044, 047 and 076: 22 namespaces (`activityLibrary` added, `manifests` and `publish` gone), `activity-library` in the feature folders and out of section 31's not-built list, and the mock's activity library beside the removed old model.
- 2026-12-11 — George Dzavashvili — Engine link (Git Issue #53, web part): section 20.1 describes the app's engine link, its
  client calls, refusals and mock rules; section 31 no longer lists it as not built.
- 2026-12-11 — George Dzavashvili — Merge of the engine link (Git Issue #53) with specs 044, 046, 047 and 076: section 31 lists neither the activity library nor the engine link as not built.
- 2026-12-11 — George Dzavashvili — Screen fixes (Git Issue #77): start-up failure handling, the language form routes, the current-language refresh rule, the unsaved-edit guard (28.1), retry on every page load failure, role names and the MCP endpoint text.
- 2026-12-11 — George Dzavashvili — Merge of the screen fixes (Git Issue #77) with specs 044, 046, 047, 053 and 076: section 23 keeps deactivation and gains the role names; section 28's table keeps the confirmation row without the delivery banner and the retry row.
- 2026-12-14 — George Dzavashvili — CI (Git Issue #38): section 30.2 says the checks also run on pull requests into `develop`, must be green before a merge into `main` or `develop` (GitHub does not enforce it today), and that no image is published and no deploy is requested from a pull request or from `develop`.
- 2026-12-14 — George Dzavashvili — Git Issue #38: section 3's layout line puts hooks in components/ and keeps model/ free of React, as the rule below it says.
- 2026-12-14 — George Dzavashvili — Review fixes of the work merged on 11 December (Git Issues #44, #46, #47, #53, #76, #77): start-up through `boot()` in `src/app/boot.tsx`, the stricter `model/` import rules, the contract snapshot refresh and fixture check, `reload()`'s promise and "Trying again…", the activity library's focus (a pending pick; the link keeps focus while loading and on failure) and 400, the engine card's kept refusal, `McpToken.expiresAt`, the Users page's own row, guards and self-demotion refusal, section 19's "Import a file" button, the retry's `preventScroll`, alert dialogs and `Promise.all`, and section 28.1's guard (reusing a marked entry after a reload or Forward, Discard's fallback, Discard on the first entry, modified clicks, `go()` after a save, and the second-Back known limit kept).
- 2026-12-14 — George Dzavashvili — Asset requirements page retired (Git Issue #75): the route table's redirect, no `GET scope/check` in the client, section 17 without its requirements link, section 17.1's link to Language assets, section 19 without the Check page and with its links back to the activity library, and section 29's axe URLs with the requirements screens.
- 2026-12-15 — George Dzavashvili — Review of PR #34 (Git Issue #75): the check path (section 17.1: "Check a language" on an engine or a book, a node with no versions or no app checked through `GET scope/check`, which is back in the client table), Language assets' link carrying and returning to the tier, the redirect of a language-only link to Language assets, section 19's Check note, and section 29's 23 axe URLs.
- 2026-12-15 — George Dzavashvili — Activity library (Git Issue #75, second review of PR #34): "Check <language>" marks a pick like the tree (PendingPick.mark) and replaces the history entry, a language node with no versions (NoVersions) has a heading, and a failed language list shows "Try again".
- 2026-12-15 — George Dzavashvili — Section 19 (Git Issue #75): the requirements screens stay as standing screens reached from the activity library (decided by George Dzavashvili on 2026-12-15); the open question is removed.
- 2026-12-16 — Bernhard Cena — Contract snapshot (Git Issue #110): section 8.1 names the snapshot's new source, the API at `98c013e`, whose `Error` enum lists every code the API sends, so the fixture check sets no code aside.
- 2026-12-16 — George Dzavashvili — The Curious Learning design system (Git Issue #112): the stack lists the three `@fontsource` packages, start-up says `ThemeProvider` takes `noSsr`, new section 7.2 describes the attribute colour scheme and the Appearance select, and the test table and section 29 follow (self-hosted fonts, one focus ring).
- 2026-12-16 — George Dzavashvili — The design system's review (Git Issue #112): section 3.4 says font files are never inlined into the start-up stylesheet (`inlineAsset` as `build.assetsInlineLimit`, checked by `npm run size`), start-up says `StartupFailure` takes `noSsr`, and the test table follows (`inlineAsset.spec.ts`, the exact font imports, the mono ligatures, the new contrast pairs).
- 2026-12-16 — George Dzavashvili — The Home page (Git Issue #111): `/` shows Home instead of redirecting to `/languages`, the menu's unlabelled Home group and the single crumb "Home", new section 7.3, the `home` feature folder, the `home` namespace (23) and its call, the contract snapshot refreshed from the API at `f158e78`, and the mock's summary.
- 2026-12-16 — George Dzavashvili — The Home page's review (Git Issue #111, PR #38): section 7.3 adds the waiting item left out while a publish runs, the app id in repeated link names, the counts' descriptions, the row header and the multiply-first percentage; section 27 notes where the mock's Home and Language assets differ; the smoke check loads Home.
- 2026-12-16 — George Dzavashvili — Users (Git Issue #117): section 23 reads `GET /api/users?status=all`, `AllowedUser` carries `status` and `deactivatedAt` (absent from an older API: active), a deactivated user stays listed with Reactivate, one deactivation or reactivation at a time, and the mock's deactivated users; a reactivation asks for confirmation, resets `addedBy` and `createdAt` and clears `deactivatedAt`; the guard holds until the list has reloaded, a stale row (409, 404) reloads it, and focus returns to the row's action once per change, only if the admin has not moved on.
- 2026-12-17 — George Dzavashvili — Syllable and sentence references (Git Issue #114, F9): section 20.2 lists the five reference kinds the builder offers, section 20.3 the picker's syllables and sentences, and section 27 the mock following the API's spec 114.
- 2026-12-18 — George Dzavashvili — Review of syllable and sentence references (Git Issue #114): section 20.3 says the reference pickers wait for the lists and what the form's note says, and section 27 that the mock's `REFERENCED` and `REFERENCE_TYPES_INVALID` messages are the API's.
- 2026-12-18 — George Dzavashvili — Section 30 adds `npm run specs:stamp` and `specs:check` (new 30.4: change-log fragments, numbers set at merge, what the script counts), CI's `verify` runs `specs:check` first, and `verify` is the branch's one full run in CI (Git Issues #137 and #143).
- 2026-12-18 — George Dzavashvili — Section 30.4 says the script reads git's index, not the working tree, and that the stamp refuses a document with changes not added (review of #143).
- 2026-12-18 — George Dzavashvili — Section 30.4 states that a document with no fragment keeps its trace targets, which can lag a stamped document's version until its own next stamp (review of #143).
- 2026-12-18 — George Dzavashvili — Section 30.4 says the stamp also refuses a fragment with edits not added (second review of #143).
- 2026-12-18 — George Dzavashvili — The new `manifests` feature (Git Issue #123): section 7.4 for the Manifests list and a manifest's page with its pin, add and remove writes, the `/manifests` routes in place of the redirect, Manifests in the Release group, the `gameManifests` client namespace and its mock, the contract snapshot from the API at `820e29a`, and the inventory's `VERSION_IS_PINNED` toast.
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): section 29 names the per-role accessibility spec files and the helper they share.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): §7.4 describes one parent route for both addresses, the grouped list, "New manifest", the language library assets card and the new writes (rename, describe, delete, on or off, title, order), and the client table adds the five routes they use.
- 2026-12-19 — George Dzavashvili — Manifests after review (Git Issue #116): §7.4 says a write answers done, refused or read again, a 404 reads the manifest again, `ManifestsPage` leaves a deleted manifest only while it is shown and focuses the list, focus after a move uses `data-app-key`, and the assets card reads again at each version and skips switched-off games.
- 2026-12-19 — George Dzavashvili — Manifests found in the browser (Git Issue #116): §7.4's one panel below `lg` read with `useMediaQuery`, the panel's `minmax(0, 1fr)` column and the "Games table" region, the assets card's checked and unchecked games, `Table`'s `label` in section 9, and the mock's language asset set answered as the API does.
- 2026-12-21 — George Dzavashvili — Manifest states (Git Issue #122, F13): section 7.4's states (chips, Promote to QA and Move back to Development, refusals, the QA lock, the Publish note per state), the client's promote and demote and the decoded state, the mock's states, seed, refusals and Publish rule, and the contract snapshot from the API's pull request #156.
- 2026-12-21 — George Dzavashvili — The Apps tab reads the list's manifest and locks itself while it is in QA (12.4, the "Not built" state hint removed), its optimistic rules show a removed or re-added app with its default title and keep the place on Reset, and the mock's Apps tab is a view of the mock's language manifest that writes it, as the API's does since Git Issue #124.
- 2026-12-21 — George Dzavashvili — The Apps tab and the Manifests page decode a manifest without a state, as an API from before Git Issue #122 sends it (12.4): the tab shows no state word and no QA lock, the page reads it as in Production.
- 2026-12-22 — Bernhard Cena — Sections 16, 17, 17.1, 26 and 27 follow the pins rule of the API's Git Issue 121: the upload's message, `InventoryItem.pinnedBy` and the "Pinned by" badge in place of the newest-version mark (`model/newestVersions.ts` removed), no "Next Publish" chip in the Activity library, and a mock whose content items carry `pinnedBy` and whose Publish ships the language manifests' pins (Git Issue #148).
- 2026-12-22 — Bernhard Cena — Sections 12.1, 12.4, 13.1, 16, 17 and 29 follow the small fixes of the test of `develop`: focus after a language is deleted, `goesLiveText`, the UI text dialog once saved and the empty texts by role, `slugProblem` before the reservation's question, `languageCount` and `gameTitle`, and one 1 px hidden-text style with the table's scroll box positioned and a confirmation described only by a description it has (Git Issue #150).
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game (Git Issue #119): section 16 decodes and shows the engine upload's schema notice, 20.2 reads, opens, saves and dismisses an app's schema proposal on the builder, and 27 says the mock answers no schema file for uploads and keeps a seeded proposal per app.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 20.2 dismisses a proposal by the upload it came from and shows a newer one when the API answers 409 `SCHEMA_PROPOSAL_REPLACED`, and 27 says the mock answers the same.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 16's schema note links a proposal to the builder for admins only.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 20.2 reads the proposal on the app page for a read-only note and names `SCHEMA_PROPOSAL_REPLACED` among the codes read.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 27 says the mock seeds Feed The Monster linked to its engine and answers no proposal when the app's engine is not the proposal's, as the API does; section 20.1 notes the one linked seed.
- 2026-12-22 — George Dzavashvili — Section 20.3 and the mock's rules describe drafts (Git Issue #120, R-56): the client's draft fields, `?draft=true`, accept and discard, the draft review on the content page (focus on the title after a review), the contents table's mark, no "Create version from this" on a draft, proposed documents (`proposed`, `proposed=true`, listed, marked and reviewed), the mock's drafts kept apart from its versions with one seeded proposed document, and what the web app on `develop` does with a draft.
- 2026-12-22 — George Dzavashvili — Section 20.3 and the mock's rules say a proposal never blocks a person (Git Issue #120, second review): accepting a proposed document whose name a content of its language has taken answers 409 `CONFLICT` and changes nothing, the page says why and asks to discard it, "Reload" after another 409 shows its newer draft, and an app's delete deletes its proposed documents.
- 2026-12-22 — George Dzavashvili — The mock's rules say the sample data shows drafts (Git Issue #120, found in the browser): the seed holds a pending draft of Feed The Monster's "English – starter levels" and a proposed "Swahili – proposed by AI" in that app, as a token's writes are stored, and `seedWithoutFtmDrafts()` leaves them out for specs that are not about them.
- 2026-12-22 — George Dzavashvili — Tokens can't change app-facing content without a person, the web half of Git Issue #83 (`specs/083-tokens-and-publish-rest`): 13 adds media drafts (the detail's `mediaDrafts`, the review section, the accept and discard calls); 16 limits the upload cards to editors and admins and always sends an engine's settings; 27 adds the mock's media drafts with one seeded draft and its editor-only uploads; 16 says the API refuses only a contributor's session, tokens still uploading; 13 says the API serves a pending draft's file to every signed-in role, as the mock does; 13 adds `pendingMediaDrafts` to the list rows, the `mediaDrafts` list filter and its place in the URL, and the mock counts and filters the same way.
- 2026-12-23 — George Dzavashvili — Section 20.3 describes the language version (Git Issue #55, R-57): the client call `appContents.createLanguageVersion` and its decoded result, the content page's section (check, then create the draft and open it) and the draft words that no longer assume an AI client; the mock's rules (match by library key, a sound by its letter and phoneme, nothing stored when missing, a pending `generated` draft on the target document or a proposed one) and the seed's Hindi and Haitian Creole letters.
- 2026-12-23 — George Dzavashvili — The review of Git Issue #55: section 20.3's client decodes the pairings, the references that need a choice, the draft waiting for review and the one replaced, and a draft summary's source, which names a draft's author truthfully; the page shows the pairings before "Create draft" and on the created draft, and the mock follows the API's suffix rule, strips a phoneme's slashes and takes it from the source language.
- 2026-12-23 — George Dzavashvili — The browser check of Git Issue #55: section 20.3's page lists distinct rows with their places (`missingRows`, `pairingRows`, `choiceRows`), focuses the created draft's title and names the new version with `defaultVersionName`.
- 2026-12-23 — George Dzavashvili — The merge with #83's web half: #83 had cited R-57, which the API's PRD (on its develop) gives to Git Issue #55, so the web's references to the media drafts of Git Issue #83 cite R-58.
- 2026-12-28 — George Dzavashvili — Git Issue #173: the screens not built for superseded versions (R-19) and past library snapshots (R-14) are marked as decided (#78, 2026-12-28), in the library section too.
- 2026-12-28 — George Dzavashvili — Cleanup after the 23 Dec release (Git Issue #172): 8.1 names the API commit the contract snapshot comes from, and the tests' section the accessibility files `a11y.library.spec.tsx` and `a11y.forms.spec.tsx`, split out of `a11y.spec.tsx`.
- 2026-12-28 — George Dzavashvili — Section 20.3 ties a language version’s create to the request that was checked, drops a check’s late answer and describes the pickers and the `choices` the client sends, and the mock takes `choices` as the API does (Git Issue #170, R-57).
- 2026-12-28 — George Dzavashvili — Section 20.3: the page does not open a created language version once its panel is no longer shown (the review of Git Issue #170).
- 2026-12-28 — George Dzavashvili — Audit log page (Git Issue #171): the `/audit-log` route and menu item, the `auditLog` namespace and new section 23.1 on the feature, how a picked entry gets focus and scroll once, and its mock entries.
- 2026-12-28 — George Dzavashvili — Reviewer roles (Git Issue #61, `specs/061-reviewer-roles`): new section 7.5 for `/review`, the audience guard in section 7, the `review` namespace in section 8, the roles in section 10, a reviewer's languages in section 23 and the mock's refusals in section 27.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the reviews (Git Issue #61): `canAddReviewers` from the session (section 10), the Users page's offered roles and confirmation (23), the review list's last page (7.5), the mock's setting and rules (27) and the refreshed contract snapshot.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the second security review (Git Issue #61): `expectedRole` and the reload on the Users page (23), the mock's live games (27) and the refreshed contract snapshot.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the third review (Git Issue #61): `expectedReviewLanguages` on the Users page (23) and the refreshed contract snapshot.
- 2026-12-29 — George Dzavashvili — Audio as a managed asset, the web half of Git Issue #39 (`specs/039-audio-managed-asset`): 13 adds the recordings' list and the note sent with an upload, the client's table names the new call, and the mock keeps every recording that was served.
- 2026-12-29 — George Dzavashvili — Four fixes from the 29 Dec release review (Git Issue #181): section 23 on the languages dialog after a 404 or 409 and after Cancel, and section 23.1 on the rows that open nothing while entries load.
- 2026-12-30 — George Dzavashvili — Audit log, a person's access (Git Issue #178): section 23.1 on `AuditChange.access`, how it is read and worded, what a person's history must ask for, and the mock's entries for changes of people, and section 8.1 on the contract snapshot.
- 2026-12-30 — George Dzavashvili — Review status of library items and recordings, the web part (Git Issue #40, `specs/040-asset-review-status`): 13 adds the review state, its calls and its filter, the client's table names the three new calls, a review carries the content marker the panel read (409 `REVIEW_CONTENT_CHANGED`), the history is read as one page, and the mock keeps reviews with four seeded letters.
- 2026-12-30 — George Dzavashvili — Rolling back to the live revision after a later attempt (Git Issue #182): section 21 says when the live revision has "Roll back to this" and when the rollback is refused as live, and what the page reads again before it asks.
- 2026-12-30 — George Dzavashvili — Recording worklist, the web half of Git Issue #41 (`specs/041-recording-worklist`): the `/library/worklist` route, `library.worklist`, new section 13.2 on the `worklist` feature with its mock, and the contract snapshot from the API's branch.
- 2026-12-30 — George Dzavashvili — Section 13.2 after the reviews (Git Issue #41): the count's status region, the first page after an upload, a failed attempt, and what the mock checks; the contract snapshot is the API branch's at `71ddfb97`.
- 2026-12-30 — George Dzavashvili — Section 13.2 after the second review (Git Issue #41): the mock needs a recording only for a blocking `audioRequired` validation.
- 2026-12-30 — George Dzavashvili — A change of a user says which role the page showed (Git Issue #183, `specs/183-expected-role`): section 23 says that the client's type requires `expectedRole`.
- 2026-12-30 — George Dzavashvili — Groups (Git Issue #65, slice 1): the `/groups` routes and menu item, the `groups` namespace, new section 7.6 on the feature and its mock, and the contract snapshot from the API branch.
- 2026-12-30 — George Dzavashvili — The words and the panel style that the Manifests and Groups pages share are in `src/shared` (Git Issue #65): sections 3 and 7.6.
- 2026-12-30 — George Dzavashvili — Section 8.1 lists the 27 namespaces, and section 7.6 says when a group is loaded again and how the mock answers a closed group and a wrong id, after the review (Git Issue #65).
- 2026-12-30 — George Dzavashvili — Section 13.2 has recording in the browser and the shared audio file field, and section 30.3 the web image's `microphone=(self)` (Git Issue #41, slice 2, `specs/175-worklist-recording`).
- 2026-12-30 — George Dzavashvili — Section 13.2 after the review (Git Issue #41, slice 2): when the microphone is let go.
- 2026-12-30 — George Dzavashvili — Section 2 gives `react-router` as `^7.18.8` and Vite as `^8.3.8`, raised to take the fixes for the open advisories (Git Issue curiouslearning/cl-cms-express-api#184).
- 2026-12-30 — George Dzavashvili — Section 2 records that `overrides` holds `parse5` at `8.1.1` for the test DOM, because no `7.x` release fixes its advisory (Git Issue curiouslearning/cl-cms-express-api#184).
- 2026-12-30 — George Dzavashvili — Section 13.2: what is still to be created on the recording worklist, and the library's "Add" dialog opened there, whose closing moves focus to the list's heading (Git Issue #41, slice 3, `specs/191-worklist-placeholders`).
- 2026-12-30 — George Dzavashvili — Review assignments (Git Issue #62, slice 1): new section 13.3 for the `review-assignments` feature, its two routes, menu item and `reviewAssignments` namespace, `invalidFieldOf`, and the review status words moved to `shared/lib/reviewLabels.ts`.
- 2026-12-30 — George Dzavashvili — Section 13.3 after the review of Git Issue #62: saving keeps the item and its fields, checks that take no answer, the item list's memoised rows and tab stop, where the focus goes, recordings that can't be played and `answeredBy`; section 9 names the shared form dialog and titled panel.
- 2026-12-30 — George Dzavashvili — Review assignments only with the session's `canUseReviewAssignments` (Git Issue #62, `specs/196-review-assignments-gate`): the permission (section 10), the menu, breadcrumb and routes (sections 7 and 7.1), what the off state shows (13.3), the mock's switch (27), and the contract snapshot from the API's `62-review-assignments-gate`.
- 2026-12-30 — George Dzavashvili — Sections 7, 8, 13, 17 and 27: the version page with its provenance and the page of one library snapshot, their client calls and the mock's record (Git Issue #58, `specs/058-build-provenance`).
- 2026-12-30 — George Dzavashvili — Section 17: the version page's library items come 50 to a page, with the shared `PagerButton` (Git Issue #58, after the review).
- 2026-12-30 — George Dzavashvili — `EditAssetDialog` passes the forms' busy state on, `UploadRecordingDialog` asks before discarding a recording, `AuditEntry.people` and the mock's version of it, and the requirement range reads R-01 to R-65 (Git Issue #200).
- 2026-12-30 — George Dzavashvili — Section 13.3 (Git Issue #62, `specs/197-review-assignments-slice2`): an item answered in part, `changedSince` on an assigned item and its recordings, drafts that name what they are about, and no cancelling of a done assignment; section 8.1, the contract snapshot; and the shared `PagerButton`.
- 2026-12-30 — George Dzavashvili — Merge of `develop` (Git Issues #200 and #62, slice 2) into build provenance (Git Issue #58): the contract snapshot is taken from the merged API, and the version page is on the shared `PagerButton`'s list.
- 2026-12-31 — George Dzavashvili — The draft preview (Git Issue #57): `DraftPreviewDialog` and `content.draftPreviewInfo` (sections 11 and 18), and "Play draft" on the Apps tab (12.4); `languages` now uses `preview` (3.2).
- 2026-12-31 — George Dzavashvili — Languages reads the API's `games` for its table and its delete rule instead of the two old counts, and the API no longer answers a user's `autoAddManifest` or an upload's `autoAddedTo` (Git Issue #45, part 1).
- 2026-12-31 — George Dzavashvili — Without `games` in the API's answer, a language's number of games is the sum of its two old counts, so an older API never makes Languages offer Delete for a language with games; part 2 of Git Issue #45 removes the fallback.

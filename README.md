# Curious Learning · Content Management (cl-cms-app)

The Curious Learning **content CMS** as a single-page app: languages and their language library, the content
inventory (version notes, orientation, game preview), uploads, publishing revisions to app users, MCP tokens and user
management. It replaces the server-rendered admin page (`server/adminUi.ts`) of `Curious-Learning-Deploy`.

Built with React 19, TypeScript (strict), Vite, React Router 7 and MUI (Material UI) with Emotion. Tests are Jest
spec files kept next to the code they test, with `jest-axe` accessibility checks. Development follows
[Spec Kit](https://github.com/github/spec-kit) spec-driven development. The feature specs are
[specs/001-cms-frontend](specs/001-cms-frontend/spec.md), [specs/002-resilience](specs/002-resilience/spec.md) (error
screens, unreachable server, keyboard checks), [specs/003-http-client](specs/003-http-client/spec.md) (the client for
cl-cms-express-api) and [specs/004-mui-migration](specs/004-mui-migration/spec.md) (MUI, theme, accessibility checks).

## Documentation

What the web app does is described in four living documents under [`docs/specs/`](docs/specs/):
[PRD](docs/specs/PRD.md) (the requirements the web app delivers), [DEVSPEC](docs/specs/DEVSPEC.md) (how it behaves),
[UISPEC](docs/specs/UISPEC.md) (every screen and state) and [TESTSPEC](docs/specs/TESTSPEC.md) (how it is checked).
They are the source of truth for behaviour, and every pull request that changes behaviour updates them
([AGENTS.md](AGENTS.md) §6).

## Design system

The look is the Curious Learning design system, in one MUI theme, `src/app/theme.ts`: the design tokens (page, paper,
outline and control borders, the six status tones), a light scheme and a dark one derived from it, and the type scale.
The fonts are Fira Sans for text, Jost for headings and JetBrains Mono for ids, self-hosted from the `@fontsource`
packages (`src/main.tsx` imports them), so no font host is contacted. The signed-in shell lives in `src/app/layout/`
(a light menu with grouped navigation, a top bar with breadcrumb, language picker and the Appearance select, which
follows the operating system until someone picks Light or Dark and remembers that on the device, a drawer on narrow
screens, a skip link). New screens compose the shared building blocks in `src/shared/ui`: `PageHeader`, `StatusChip`,
`SectionCard`, `FilterBar` and `ListDetailLayout` ([specs/015-ux-visual-design](specs/015-ux-visual-design/spec.md),
[specs/112-design-system](specs/112-design-system/spec.md)).

## Running it

```bash
npm run dev
```

By default the app runs against an **in-memory mock** of the CMS server, so no backend is needed. The sign-in screen
offers "Sign in as admin / user / contributor", so every role can be explored. The mock data resets on reload; the
chosen role is remembered for the browser tab.

In the dev tools console, `cmsMock` drives the mock for manual QA:

| Call | Effect |
| ---- | ------ |
| `cmsMock.failNext('Boom')` | The next API call fails with "Boom" (a server error) |
| `cmsMock.failNextNetwork()` | The next API call fails as if the server could not be reached |
| `cmsMock.setOffline(true)` | Every API call fails as if the server were down, until `cmsMock.setOffline(false)` |
| `cmsMock.expireSession()` | The next call reports an expired session |
| `cmsMock.setProvider('firebase')` + reload | The sign-in screen shows "Sign in with Google" (a fake; `'mock'` brings the role picker back) |
| `cmsMock.nextGoogleSignIn({ email: 'stranger@example.org' })` | The next Google sign-in uses that account (not on the list: "isn't allowed") |
| `cmsMock.nextGoogleSignIn({ failure: 'popup-blocked' })` | The next Google sign-in fails: `'cancelled'`, `'popup-blocked'` or `'network'` |
| `cmsMock.reset()` | Restores the seed data |

### Against the CMS API (cl-cms-express-api)

```bash
cp .env.example .env.local   # then set VITE_API_MODE=http
npm run dev                  # on http://localhost:5712, with cl-cms-express-api running on http://localhost:5713
```

| Variable | Values | Default |
| -------- | ------ | ------- |
| `VITE_API_MODE` | `mock` · `http` | `mock` |
| `VITE_API_BASE_URL` | the API origin, only when it is on another origin | empty (same origin) |
| `CMS_API_PROXY_TARGET` | where the dev/preview server forwards `/api` and `/health` | `http://localhost:5713` |

Every setting, and where its value comes from (mock, local, production), is in [.env.example](.env.example) and
[env.README.md](env.README.md). `VITE_*` values end up in the browser bundle: never put a secret in one.

The HTTP client (`src/shared/api/http/`) follows the API's contract, `cl-cms-express-api/docs/openapi.yaml`, as mapped in
[specs/003-http-client/contracts/http-mapping.md](specs/003-http-client/contracts/http-mapping.md). With the API's mock
sign-in, the sign-in screen shows the same role picker as mock mode; with its Firebase sign-in it shows "Sign in
with Google" (spec 010; the three sign-in modes are in [env.README.md](env.README.md) §4). Every `CmsApi` operation works over HTTP:
uploads are multipart with an idempotency key (resubmitting the same file after a dropped connection doesn't store it
twice), icons load same-origin, and previews play from the API's sandboxed capability URLs. Rate limits and in-progress
uploads say when to try again, and server errors end with the request id to quote in a bug report. Pages only use
`useApi()`, so the mock and the HTTP client are interchangeable.

## When things fail

- **Server unreachable at start-up**: if the session check gets no answer or a server error, the CMS shows "Can't
  reach the CMS server" with Retry instead of the sign-in screen. Only "nobody is signed in" or an ended session (401)
  leads to sign-in. To see it, run with `VITE_API_MODE=http` while the API is stopped.
- **A section fails**: a section that crashes, or whose code can't be downloaded (for example after a new release),
  shows an error inside the page frame with **Try again** and/or **Reload page**; the header and navigation keep
  working. A failure outside any section shows a full-page message.
- **Sign-out fails**: an error toast says why, and you stay signed in.

The error kinds an API implementation must report (`ApiError`, `SessionExpiredError`, `NetworkError`) are in
[specs/002-resilience/contracts/errors.md](specs/002-resilience/contracts/errors.md).

## Routes

`/sign-in` · `/` (Home, where the CMS starts) · `/languages` (`/new`, `/:code`, `/:code/edit`) · `/library` · `/library/snapshots/:id` · `/ui-text` · `/apps` (`/new`, `/:id`,
`/:id/edit`, `/:id/schema`, `/:id/schema/versions`, `/:id/schema/versions/:revision`, `/:id/contents/new`,
`/:id/contents/:contentId`) · `/inventory` · `/inventory/versions/:id` · `/inventory/requirements` (`/language-assets`, `/:engine/versions`,
`/:engine/edit`; the bare address opens `/activity-library`) · `/activity-library` · `/upload` · `/manifests` (`/:id`) · `/publish` · `/tokens` · `/users` (admins only). The old `/graphemes` and `/words` addresses redirect to the Library's tabs. The full table,
with who may open each route, is in the [DEVSPEC](docs/specs/DEVSPEC.md) (route table); the Library and UI text show the
language chosen in the header's picker. The `/new` and `/edit` addresses of languages and contents are for editors;
`/apps/new`, `/apps/:id/edit`, `/apps/:id/schema`, `/inventory/requirements/:engine/edit` and `/users` for admins.

### Apps ([spec 008](specs/008-app-management/spec.md))

- **Apps** lists the games the CMS manages. Registering an app takes its name, URL and a schema designed in the
  builder, saved as its revision 1 (active); the app doesn't have to serve a schema. Editing an app changes its name
  and URL only. The schema is edited under **Edit schema** ([spec 013](specs/013-schema-builder/spec.md)): every save
  is a numbered version that an admin activates on its page. An existing JSON Schema can be imported into the builder
  from a file, or fetched once from `<app URL>/content-schema.json` when the admin asks for it.
- A content is one JSON document per language, edited in a **Form** generated from the app's schema
  (react-jsonschema-form; levels and other lists of objects open one item at a time, so a full FTM language stays
  responsive) or as **JSON**. It is checked against the schema in the browser before it is sent.
- **CMS pickers** ([spec 009](specs/009-cms-pickers/spec.md)): a string field the schema marks with `x-cms-source`
  (`"grapheme"`, `"word"`, `"audio"` or a list of them; FTM 2.1.0 marks the stone text, the prompt text and the prompt
  recording) offers the content language's CMS graphemes and/or words, or, for `"audio"`, the grapheme sounds and words
  that have a recording, whose public audio link is written and can be played. Any other text is still accepted and
  marked "Not in CMS"; it never blocks saving. Picking one field never fills another. The lists load once per language
  and follow the **Content language** select; contributors see plain values. In mock mode the seed has no recordings:
  upload one on a grapheme or word page to see it offered (its public link points at `VITE_API_BASE_URL`).
- **Launch** opens the app in a new tab with `?content=<the content's public address>`
  (`<VITE_API_BASE_URL or the CMS's own address>/api/public/contents/<id>`).
- **Mock mode**: for the builder's import, every app URL "serves" the seeded Feed The Monster schema, except hosts
  under `.invalid` (e.g. `https://gone.invalid/`), which fail to load, to try the error. Nothing serves the mock's
  documents over HTTP: a launched app opens with the right `content` address, and only the seeded English content (it
  has the API seed's id) can be fetched, from a running cl-cms-express-api; see
  [quickstart.md](specs/008-app-management/quickstart.md).

## Scripts

| Command                 | Purpose                                           |
| ----------------------- | ------------------------------------------------- |
| `npm run dev`           | Start the Vite dev server                         |
| `npm run build`         | Type-check (`tsc -b`) and build for production    |
| `npm run preview`       | Serve the production build                        |
| `npm test`              | Run the `*.spec.ts(x)` files with Jest            |
| `npm run test:watch`    | Run tests in watch mode                           |
| `npm run test:coverage` | Run tests with a coverage report; fails below 80% on any measure |
| `npm run typecheck`     | Type-check the app, tests and config              |
| `npm run lint`          | Lint with oxlint                                  |
| `npm run verify`        | lint → typecheck → test with coverage (≥ 80%) → build → size (all gates) |
| `npm run size`          | Build; check the chunk graph and initial JS (Vite's gzip sizes) against the 150 kB budget |
| `npm run smoke:prod`    | Optional: build (mock mode), `vite preview`, and load `/sign-in` and Home in the installed Edge or Chrome |
| `npm run specs:stamp`   | At merge time: version, date and change-log lines for the spec documents from `docs/specs/changes/`, and the TESTSPEC's section 3 counts (`-- --dry-run` to preview) |
| `npm run specs:check`   | Check the change-log fragments and the TESTSPEC's section 3 counts (CI runs it in `verify`) |

## Project structure (feature-driven)

```text
src/
├── app/                 # Providers, routes, layout (header, side nav)
├── features/
│   ├── auth/            # Session, sign-in, route guards, role permissions
│   ├── languages/  inventory/  preview/
│   ├── upload/  publish/  tokens/  users/
│   ├── current-language/  graphemes/  words/   # The header's language picker; spec 007's sections
│   │   ├── components/  # Pages and components, each with its *.spec.tsx beside it
│   │   ├── model/       # Pure TypeScript domain logic (+ *.spec.ts)
│   │   └── index.ts     # The feature's public API
├── shared/
│   ├── api/             # CmsApi contract, DTOs, errors, ApiProvider, mock/ and http/
│   ├── hooks/           # useAsync
│   ├── lib/             # Formatting and media-file helpers
│   └── ui/              # Thin MUI-based primitives, layout pieces, toasts, confirm dialogs
└── test/                # Jest environment, setup and render helpers
```

## Writing tests

1. Put the test next to its target: `LanguagesPage.tsx` → `LanguagesPage.spec.tsx`, `buildTree.ts` → `buildTree.spec.ts`.
2. Name `it(...)` cases after the spec's acceptance criteria.
3. Drive the UI with React Testing Library and `user-event`, querying by role and label.

Jest only picks up `*.spec.ts(x)` files. `renderRoute()` (`src/test/render.tsx`) mounts one page with the providers,
a memory router and the mock; `renderApp()` (`src/app/test/renderApp.tsx`) mounts the whole app at a URL (its
`beforeRender` option sets up the mock first, e.g. `(c) => c.setOffline(true)`). For keyboard-only checks, `tabTo()`
(`src/test/keyboard.ts`) presses Tab until an element has focus.

Accessibility: the three files `src/app/a11y.<role>.spec.tsx` (contributor, user, admin; one sweep in `src/test/a11y.tsx`) run axe
(`jest-axe`) on every page for each role, and `src/app/a11y.spec.tsx`, `a11y.library.spec.tsx` and
`a11y.forms.spec.tsx` run it on the start-up and error screens, the not-authorized screens, the editor forms and every
dialog while open; it must find zero violations. jsdom can't paint, so jest-axe skips axe's color
rules; `src/app/theme.spec.tsx` checks the theme's colors for WCAG AA contrast in light and dark instead.

## Styling and UI components

- Screens use MUI components, imported one per path (`import Button from '@mui/material/Button'`), never from the
  `@mui/material` barrel; icons likewise (`@mui/icons-material/Close`).
- The theme is `src/app/theme.ts`: palette (light and dark, following the operating system's setting through CSS
  variables), shape, typography and focus ring. Colors come only from the theme (`'error.main'`, `'text.secondary'`),
  through `sx` or `styled`; there are no utility classes or `className` strings.
- `src/shared/ui` holds thin wrappers the pages share (`Button` variants, `Card`, `Badge`, `Dialog`, form fields,
  `Table`, layout pieces such as `Field`, `Row`, `Muted`, `ErrorText`). Use them first; add a wrapper there when
  several screens need the same MUI setup, with its `*.spec.tsx`.
- Start-up budget (gate 5 of `npm run verify`): the code every first visit loads (the entry chunk and its static
  imports) must stay within 150 kB gzip, as Vite reports it (`npm run size`), and the built chunk graph must be sound:
  no import cycle between chunks, no chunk statically importing a lazy one (`src/build/chunkGraph.ts`). Only the providers, the session check,
  the guards and the error and unavailable screens load at start-up; the signed-in shell, the sign-in page, sections
  and dialogs load on demand, each behind a loading state and an error boundary, and the shell
  prefetches likely-next code while the browser is idle. Shared lazy code is grouped by the chunk settings in `vite.config.ts`.
  `src/app/startup.spec.ts` walks the start-up import graph and fails on screen-specific MUI components there.
- Routing is declarative (`BrowserRouter` + `useRoutes` in `src/app/AppRoutes.tsx`); route errors are caught by
  `RouteErrorBoundary`, not the data router's `errorElement` (about 16.6 kB gzip more at start-up).

## Deploying

GitHub Actions (`.github/workflows/`) runs the quality gates on every pull request into `main` or `develop` (the same
checks, which must be green before a merge into either branch, though GitHub does not enforce it today; no image is
published and no deploy is requested from a pull request or from `develop`). A merge to `main`
builds the web image (`Dockerfile`, spec 012) once, pushes `web:<commit>`, and opens a pull request on
cl-cms-infra-tofu that pins it for the test VM; merging that deploys test. Only test deploys: dev and prod are
placeholders that fail closed. Each environment's build settings are committed (`.env.cms-test`, `.env.cms-prod`; see
[env.README.md](env.README.md)), and a mock-mode build can never reach prod. The workflows, their GitHub Environments
and secrets, and the web image are in [docs/deploy.md](docs/deploy.md)
([specs/014-env-pipeline](specs/014-env-pipeline/tasks.md)).

## Production smoke check

`npm run smoke:prod` builds the app in mock mode, serves it with `vite preview` on port 4179 and drives the installed
Microsoft Edge (or Google Chrome) headless through `playwright-core`: `/sign-in` must show its heading, signing in as
admin must load the signed-in shell and Home, and the page must report no uncaught errors. It is not part of
`npm run verify` (it needs a desktop browser); run it before handing over a build. It catches failures only a real
browser running the built files shows, such as the chunk cycle that once crashed the production build.

## Spec-driven development

This project follows Spec Kit. See [AGENTS.md](AGENTS.md) for the full workflow and
[.specify/memory/constitution.md](.specify/memory/constitution.md) for the principles.

0. Read the relevant sections of the living specs in [`docs/specs/`](docs/specs/), and update them in the same pull
   request. A feature folder takes its GitHub issue's number (AGENTS.md §6).
1. In Claude Code, run `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`.
2. Make **one commit per task**: `<type>(<feature>): <TaskID> <summary>`, on a work branch cut from `develop`. Pull
   requests target `develop`; only `develop` is merged into `main` (AGENTS.md §1).
3. When the feature is done, update [CHANGELOG.md](CHANGELOG.md) and generate `specs/<###-feature>/test-plan.md`.
4. Add a library only when it's necessary, and justify it in the feature's `plan.md`.

## Licence

MIT. See [LICENSE](LICENSE).

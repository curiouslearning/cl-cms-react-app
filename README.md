# cl-cms-app

The Curious Reader **content CMS** as a single-page app: languages, the content inventory (promote/demote, version
notes, orientation, game preview), manifests, uploads, publishing to the PUBLIC bucket, MCP tokens and user
management. It replaces the server-rendered admin page (`server/adminUi.ts`) of `Curious-Learning-Deploy`.

Built with React 19, TypeScript (strict), Vite, React Router 7, Tailwind CSS v4 and shadcn/ui. Tests are Jest spec
files kept next to the code they test. Development follows [Spec Kit](https://github.com/github/spec-kit)
spec-driven development. The feature spec is [specs/001-cms-frontend](specs/001-cms-frontend/spec.md).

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
| `cmsMock.failNext('Boom')` | The next API call fails with "Boom" |
| `cmsMock.failNextPublish('R2 down')` | The next publish to PUBLIC fails |
| `cmsMock.expireSession()` | The next call reports an expired session |
| `cmsMock.reset()` | Restores the seed data |

### Against the real server

| Variable | Values | Default |
| -------- | ------ | ------- |
| `VITE_API_MODE` | `mock` · `http` | `mock` |
| `VITE_API_BASE_URL` | CMS server origin, e.g. `http://localhost:5000` | same origin |

The HTTP client (`src/shared/api/http/createHttpApi.ts`) is a typed placeholder that another agent is filling in. It
implements the `CmsApi` contract in `src/shared/api/CmsApi.ts`; the endpoint mapping is in
[contracts/cms-api.md](specs/001-cms-frontend/contracts/cms-api.md). Pages only use `useApi()`, so swapping the
implementation changes no page.

## Routes

`/sign-in` · `/languages` (`/new`, `/:code/edit`) · `/inventory` · `/manifests` (`/new`, `/:id`) · `/upload` ·
`/publish` · `/tokens` · `/users` (admins only). See [contracts/routes.md](specs/001-cms-frontend/contracts/routes.md).

## Scripts

| Command                 | Purpose                                           |
| ----------------------- | ------------------------------------------------- |
| `npm run dev`           | Start the Vite dev server                         |
| `npm run build`         | Type-check (`tsc -b`) and build for production    |
| `npm run preview`       | Serve the production build                        |
| `npm test`              | Run the `*.spec.ts(x)` files with Jest            |
| `npm run test:watch`    | Run tests in watch mode                           |
| `npm run test:coverage` | Run tests with a coverage report                  |
| `npm run typecheck`     | Type-check the app, tests and config              |
| `npm run lint`          | Lint with oxlint                                  |
| `npm run verify`        | lint → typecheck → test → build (all gates)       |

## Project structure (feature-driven)

```text
src/
├── app/                 # Providers, routes, layout (header, side nav, delivery banner)
├── features/
│   ├── auth/            # Session, sign-in, route guards, role permissions
│   ├── languages/  inventory/  preview/  manifests/
│   ├── upload/  publish/  tokens/  users/
│   │   ├── components/  # Pages and components, each with its *.spec.tsx beside it
│   │   ├── model/       # Pure TypeScript domain logic (+ *.spec.ts)
│   │   └── index.ts     # The feature's public API
├── shared/
│   ├── api/             # CmsApi contract, DTOs, errors, ApiProvider, mock/ and http/
│   ├── hooks/           # useAsync
│   ├── lib/             # cn(), formatting helpers
│   └── ui/              # shadcn/ui primitives, toasts, confirm dialogs
└── test/                # Jest environment, setup and render helpers
```

## Writing tests

1. Put the test next to its target: `LanguagesPage.tsx` → `LanguagesPage.spec.tsx`, `buildTree.ts` → `buildTree.spec.ts`.
2. Name `it(...)` cases after the spec's acceptance criteria.
3. Drive the UI with React Testing Library and `user-event`, querying by role and label.

Jest only picks up `*.spec.ts(x)` files. `renderRoute()` (`src/test/render.tsx`) mounts one page with the providers,
a memory router and the mock; `renderApp()` (`src/app/test/renderApp.tsx`) mounts the whole app at a URL.

## Adding UI components

```bash
npx shadcn@latest add dialog
```

`components.json` puts new components in `src/shared/ui`.

## Spec-driven development

This project follows Spec Kit. See [AGENTS.md](AGENTS.md) for the full workflow and
[.specify/memory/constitution.md](.specify/memory/constitution.md) for the principles.

1. In Claude Code, run `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`.
2. Make **one commit per task**: `<type>(<feature>): <TaskID> <summary>`.
3. When the feature is done, update [CHANGELOG.md](CHANGELOG.md) and generate `specs/<###-feature>/test-plan.md`.
4. Add a library only when it's necessary, and justify it in the feature's `plan.md`.

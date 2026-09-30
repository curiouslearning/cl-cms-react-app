# Contract: Routes

Addresses are path-based and relative to the router `basename` (`import.meta.env.BASE_URL`, `/` by default).

| Path | View | Guard | Nav label |
| ---- | ---- | ----- | --------- |
| `/sign-in` | Sign-in screen (session-expired and not-configured notices) | Signed out only. A signed-in user is redirected to `/` | — |
| `/` | Redirects to `/languages` | Session | — |
| `/languages` | Languages table | Session | Languages |
| `/languages/new` | Table + Add language form | Session + editor | — |
| `/languages/:code/edit` | Table + Edit language form. An unknown code shows "not found" | Session + editor | — |
| `/inventory` | Inventory tree | Session | Inventory |
| `/manifests` | Manifest list | Session | Manifests |
| `/manifests/new` | New manifest editor | Session + editor | — |
| `/manifests/:id` | Manifest editor (read-only for contributors and the protected manifest). An unknown id shows "not found" | Session | — |
| `/upload` | Slug reservation + upload forms | Session | Upload |
| `/publish` | Publish status & actions | Session | Publish |
| `/tokens` | MCP tokens | Session | MCP tokens |
| `/users` | User Management | Session + admin | User Management (admins only) |
| `*` | "Page not found" + link to `/` | Session | — |

**Guards**

- **Session** (`RequireSession` layout):
  - while the session loads, show "Loading…";
  - when signed out, redirect to `/sign-in`, keeping the requested location in `state.from`, and return there after
    signing in.
- **Editor / admin** (`RequireRole`): renders "You are not authorized to view this page." with a link back. It never
  renders the child route.
- **Signed-in layout**: header, side nav, delivery banner and `<Outlet>`. Everything under **Session** renders inside
  it.

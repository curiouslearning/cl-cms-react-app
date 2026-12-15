# Contract: the engine link as the web app uses it

From the API's `docs/openapi.yaml` (spec 040). Read-only for this repository.

## Reads

- `GET /api/apps` → `AppSummary[]`, each with `engineSlug: string | null`.
- `GET /api/apps/{id}` → `App` with `engineSlug: string | null`.
- `GET /api/engines` → initialized engines (`slug`, `title`, …): the engines that can be linked.

## Write (admins)

`PATCH /api/apps/{id}` with body `{ "engineSlug": "<slug>" }` (link or move) or `{ "engineSlug": null }` (unlink).
Nothing else is sent, so the name and URL stay unchanged.

| Answer | When | Web shows |
|---|---|---|
| 200 `App` | Linked, moved, unlinked, or the same engine again | Toast; the card shows the new link |
| 400 `VALIDATION_ERROR` at `engineSlug` | Unknown engine, empty or too long | The server's message by the action |
| 403 `FORBIDDEN` | Not an admin (the UI does not offer it) | The server's message |
| 404 `NOT_FOUND` | The app was deleted meanwhile | The server's message |
| 409 `ENGINE_ALREADY_LINKED`, `details: { engineSlug, appId, appName }` | Another app holds the engine | "The engine "<slug>" is already linked to the app "<appName>"." with "Open <appName>", and the picker reloads |

## UI contract (S13, S14)

- S13 Game library: column "Engine": the slug, or "Not linked".
- S14 App detail, card "Engine" (region named "Engine"):
  - Linked: "This app's active schema version is the gameplay data schema of the engine "<slug>"."
  - Not linked: "This app is not linked to an engine." Admins: "Link it to the engine whose gameplay data it
    describes." Others: "An admin links it to its engine."
  - Admins: select "Engine" ("Not linked", then "<title> (<slug>)", "<title> (<slug>) — linked to <app>" disabled),
    button "Save engine" ("Saving…"; `aria-disabled` with "Pick another engine to save." while the pick is the current
    link). No engines: "No engine has been uploaded yet, so there is nothing to link." Loading: "Loading…". Failure:
    "Couldn't load the engines: <message>" with "Try again to load the engines".
  - Confirm move: title "Move "<app>" to the engine "<to>"?", text "The engine "<from>" will have no gameplay data
    schema until an app is linked to it. The schema versions and contents stay with this app.", button "Move".
  - Confirm unlink: title "Unlink "<app>" from the engine "<from>"?", same text, button "Unlink".
  - Toasts: "App "<name>" linked to the engine "<slug>"", "App "<name>" moved to the engine "<slug>"", "App "<name>"
    unlinked from the engine "<slug>"".

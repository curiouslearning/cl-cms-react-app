# Routes and links (Git Issue #75)

| Route | Before | After |
|---|---|---|
| `/inventory/requirements` (`?engine=&book=&language=`) | S22 Asset requirements | Redirect (replace) to `/activity-library` with the same three parameters, those present only |
| `/inventory/requirements/language-assets?language=` | S25 | Unchanged; link "Back to the activity library" (`/activity-library`) instead of "Asset requirements" |
| `/inventory/requirements/:engine/versions` (`?book=`) | S23 | Unchanged; link "Back to the activity library" (`/activity-library?engine=…[&book=…]`) instead of "Back to results" |
| `/inventory/requirements/:engine/edit` (`?book=`, `?from=`) | S24, admin | Unchanged; link "Back to the activity library" as S23, guarded by the unsaved-changes question |
| `/activity-library?…&language=` | S34 language tier | Adds "<name>'s language assets" to S25 for that language |
| `/inventory` | S20 with "Asset requirements" | No "Asset requirements" button |

Client: `RequirementsApi.check` (`GET /api/requirements/:engine[/cores/:core]/check?language=`) is removed from the web
client. No other call changes.

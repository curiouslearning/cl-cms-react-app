# Quickstart: check CLT-215 by hand

Needs the API with CLT-206 and CLT-213 (test: https://35-188-149-126.sslip.io), or the mock (`npm run dev`).

1. Sign in as an editor. The sidebar's Release group has Publish and no Manifests. Open `/manifests/anything`: you
   land on Languages.
2. As admin, Users: no "Auto-add manifest" column.
3. Content versions: no development/production badges, no promote/demote. In a slot with two versions, only the higher
   one says "goes live on next Publish".
4. Turn "Can be played offline" off for an engine: the toast confirms; reload: it stays off. Turn it back on.
5. Delete an old (not live) version: confirm; it disappears; "Version deleted".
6. Delete the live version: confirm; the second dialog explains it is live; "Delete anyway"; the toast says to publish
   again; the next version is now marked. Publish again from the Publish page.
7. As a contributor: tags instead of the switch, no delete buttons.
8. Upload a pack: the toast says "… uploaded (vN). It goes live on the next Publish."

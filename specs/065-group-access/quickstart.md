# Quickstart: check the Groups screen

1. `VITE_API_MODE=mock npm run dev`, sign in as an editor, open "Groups" in the menu.
2. The notice says groups do not reach phones yet. The sample groups show, open ones first.
3. "New group": try the code of a sample group (refused, the dialog stays), then a free one. The new group opens.
4. "Give a manifest", choose one; give another of the same language: the dialog names the one it replaces.
5. On Manifests, delete the manifest just given: refused, naming the group.
6. Take it away, close the group, reopen it.
7. Sign in as a contributor: the same pages with no actions.
8. Repeat 2 to 4 in dark mode and at 375 pixels.

Automated: `npm test -- src/features/groups src/shared/api src/app`.

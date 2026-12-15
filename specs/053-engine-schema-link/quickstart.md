# Quickstart: check the engine link

## Automated

```bash
npx jest src/features/apps/components/EngineLinkCard.spec.tsx src/features/apps/model/engineLink.spec.ts \
  src/features/apps/components/AppListPage.spec.tsx src/features/apps/components/AppDetailPage.spec.tsx \
  src/shared/api/http/apps.spec.ts src/shared/api/mock/apps.spec.ts src/shared/api/schemaErrors.spec.ts
npm run verify
```

## By hand (mock mode, `npm run dev`)

1. Sign in as an admin, open Game library: every app shows "Not linked" in the "Engine" column.
2. Open "Feed The Monster": the "Engine" card says it is not linked. Pick "Feed The Monster (feed-the-monster)", save:
   toast, and the card states the link. Back on the list, the column shows `feed-the-monster`.
3. Open another app: the picker shows "Feed The Monster (feed-the-monster) — linked to Feed The Monster", disabled.
4. Back on the first app, pick another engine and save: a confirmation asks to move; confirm. Pick "Not linked", save:
   a confirmation asks to unlink; confirm.
5. Sign in as an editor: the card shows the link with no picker.

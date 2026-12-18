# Quickstart: validating Git Issue #75

1. `npm run dev` (mock API), sign in as an admin.
2. Open `/inventory/requirements?engine=word-garden&book=the-fox&language=sw`: the activity library opens at that
   language tier; Back does not return to the old address.
3. Content versions (`/inventory`) has no "Asset requirements" button; no page says "POC for CLT-129".
4. On the activity library, pick a language tier: "<name>'s language assets" opens Language assets for it; its
   "Back to the activity library" link returns.
5. Pick a game, follow "Requirement versions": "Back to the activity library" returns to the game; as an admin "Edit list" opens
   the editor, whose "Back to the activity library" asks before leaving unsaved edits.
6. Gates: `CI=true npm run verify` (the new and grown specs: `RequirementVersionsPage.spec.tsx`,
   `RequirementsRedirect.spec.tsx`, `http/requirements.spec.ts`, `a11y.spec.tsx`).

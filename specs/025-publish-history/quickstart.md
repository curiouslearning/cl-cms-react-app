# Quickstart: Publish page: preview, history and rollback

1. `npm run dev` (mock API). Sign in as `user` (an editor) and open `/publish`.
2. The Preview card lists what would change against revision 3; History lists revisions 3, 2 and 1.
3. Press "Roll back to revision 1", confirm: the success names the new revision; the live revision says "Rollback of
   revision 1" and the banner warns about the next Publish; the preview compares with the rollback.
4. Publish: the confirmation says how many languages and apps will be live.
5. Sign in as `contributor`: everything shows, without Publish or "Roll back to this".
6. Tests: `npx jest src/features/publish src/shared/api src/app/a11y.spec.tsx src/app/App.spec.tsx`.

Against the real API: only once cl-cms-express-api PR #28 is merged and deployed.

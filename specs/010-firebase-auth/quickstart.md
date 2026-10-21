# Quickstart: trying Google sign-in

## In-browser mock (no server, no Google)

1. `npm run dev`, open the CMS.
2. In the browser console: `cmsMock.setProvider('firebase')`, then reload. The sign-in page shows "Sign in with
   Google".
3. Click it: the fake Google sign-in signs in as the mock's first admin.
4. Try the failures from the console before clicking:
   - `cmsMock.nextGoogleSignIn({ email: 'stranger@example.org' })`: not allowed (shows the email).
   - `cmsMock.nextGoogleSignIn({ failure: 'cancelled' })`, `'popup-blocked'` or `'network'`.
   - `cmsMock.nextGoogleSignIn({ email: 'contributor@curiouslearning.org' })`: signs in as that listed user.
5. `cmsMock.setProvider('mock')` and reload to get the role picker back.

## Against cl-cms-express-api with Firebase (012)

1. Run the API with its Firebase provider settings (dedicated project, or common project plus tenant; see the API's
   `env.README.md`). `curl http://localhost:3000/api/me` shows `"provider": "firebase"` and a `firebase` object.
2. The Firebase project must list `localhost` as an authorized domain.
3. In the CMS's `.env.local`, set `VITE_API_MODE=http` and leave `VITE_API_BASE_URL` empty. Then `npm run dev`.
4. Sign in with an allowed account, then with an account that isn't on the allowlist (403 message), then sign out and
   sign in as someone else (the account chooser opens, and you land on the home page).

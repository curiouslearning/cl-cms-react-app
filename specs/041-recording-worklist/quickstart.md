# Quickstart: Recording worklist page (web)

1. `VITE_API_MODE=mock npm run dev -- --host 127.0.0.1 --port 5760`, sign in as the sample user.
2. Library, "Recording worklist": English lists its unrecorded letters, syllables, words and sentences.
3. "Upload" on a word, choose an MP3, "Upload recording": the toast says it is saved and the word is gone.
4. Sign in as the sample contributor: the same list, no "Upload".
5. Tests: `npx jest src/features/worklist src/shared/api --maxWorkers=2`.

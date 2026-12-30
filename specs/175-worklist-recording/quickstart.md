# Quickstart: Record in the browser from the worklist (web)

1. `VITE_API_MODE=mock npm run dev -- --host 127.0.0.1 --port 5760`, sign in as the sample user (localhost counts as a
   safe address, so the browser gives the microphone).
2. Library, "Recording worklist", "Upload" on a word, "Record", allow the microphone, speak, "Stop", play it, "Record
   again", "Stop", "Upload recording": the word leaves the list.
3. Block the microphone for the site and try again: the dialog says why, and a file still uploads.
4. The header: build and run the image, then `node scripts/web-image/check-server.mjs --url http://127.0.0.1:<port>`.
5. Tests: `npx jest src/features/worklist src/shared/ui/audio-file-field.spec.tsx --maxWorkers=2`.

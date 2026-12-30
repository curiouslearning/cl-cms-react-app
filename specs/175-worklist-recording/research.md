# Research: Record in the browser from the worklist (web)

- **What the API accepts of what browsers record.** `audio/webm` and `audio/ogg`, parameters such as `;codecs=opus`
  ignored, checked by their first bytes (API `src/shared/http/media-types.ts`; its scenario in `phonics.api.feature`
  uploads `audio/webm;codecs=opus`). **Decision**: no API change; record the first supported of WebM and Ogg, with Opus.
  MP4 (older Safari) is refused by the API, so recording is not offered there.
- **The type sent.** `checkFile` compares the whole type, so the take is a `File` of the bare type (`audio/webm`).
- **The size.** The recorder hands over data each second; it is stopped 256 kB before 5 MB, as the last piece comes after
  the stop. `checkFile` still decides at the end.
- **The header.** `docker/web/Caddyfile` sent `microphone=()`, which makes `getUserMedia` fail with `NotAllowedError`
  without asking the person. **Decision**: `microphone=(self)`. The edge (infra repository) sets no such header.
- **The player.** The library's `PlayButton` plays an address of the API inside that feature. A take needs replaying and
  pausing: the browser's own controls do it, by keyboard too. A take from Chrome shows no length until it has played.
- No data model and no contract: nothing is stored and the API does not change.

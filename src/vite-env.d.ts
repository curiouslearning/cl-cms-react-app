/// <reference types="vite/client" />

/**
 * Settings the app reads at build time (`import.meta.env`). Every `VITE_*` value is copied into the browser bundle,
 * so none may hold a secret. Documented in `.env.example` and `env.README.md`.
 */
interface ImportMetaEnv {
  /** `http` uses the real CMS API; anything else (or unset) uses the in-memory mock. Validated by `apiMode()`. */
  readonly VITE_API_MODE?: string
  /** Origin (and optional path) of the CMS API in `http` mode. Empty means same origin (the dev proxy). */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

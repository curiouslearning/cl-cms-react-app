import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

/** Where the dev and preview servers forward API calls (decision D4). Not `VITE_`-prefixed: it never reaches the bundle. */
const DEFAULT_API_PROXY_TARGET = 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env['CMS_API_PROXY_TARGET'] || DEFAULT_API_PROXY_TARGET
  // Same-origin in development, so the API's SameSite=Lax session cookie is sent without CORS.
  const proxy: Record<string, ProxyOptions> = {
    '/api': { target, changeOrigin: true },
    '/health': { target, changeOrigin: true },
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: { proxy },
    preview: { proxy },
  }
})

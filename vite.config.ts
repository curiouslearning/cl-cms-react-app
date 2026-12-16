import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite'

import { inlineAsset } from './src/build/inlineAsset.ts'
import { prefetchManifest } from './src/build/prefetchManifest.ts'

/**
 * Where the dev and preview servers forward API calls (decision D4): the standalone API's port (spec 013, contract §12).
 * Not `VITE_`-prefixed: it never reaches the bundle.
 */
export const DEFAULT_API_PROXY_TARGET = 'http://localhost:5713'
/** The dev server's port in the user's CMS block 5710–5719 (spec 013, contract §12); a busy port fails, never moves. */
export const DEV_SERVER_PORT = 5712

/**
 * Writes `prefetch.json`: for each prefetch target, the built files to hint with `<link rel="prefetch">` (spec 004,
 * T049; `src/build/prefetchManifest.ts`). The app reads it while idle instead of calling `import()`.
 */
function prefetchManifestPlugin(): Plugin {
  return {
    name: 'cms-prefetch-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).flatMap((output) =>
        output.type === 'chunk'
          ? [{ fileName: output.fileName, imports: output.imports, facadeModuleId: output.facadeModuleId, isDynamicEntry: output.isDynamicEntry }]
          : [],
      )
      this.emitFile({ type: 'asset', fileName: 'prefetch.json', source: JSON.stringify(prefetchManifest(chunks)) })
    },
  }
}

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
    plugins: [react(), prefetchManifestPlugin()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: { port: DEV_SERVER_PORT, strictPort: true, proxy },
    preview: { proxy },
    build: {
      // Font files stay files, never base64 in the start-up stylesheet (spec 112; src/build/inlineAsset.ts).
      assetsInlineLimit: inlineAsset,
      rolldownOptions: {
        output: {
          codeSplitting: {
            // React and the other CommonJS packages every page needs share one chunk. Left alone, Rolldown put its
            // CommonJS helpers into the first lazy chunk that needed them (the mock data layer), and the entry then
            // imported that chunk statically, defeating its lazy loading (spec 004, T026).
            groups: [
              {
                name: 'react',
                test: /node_modules\/(react|react-dom|scheduler|react-is|hoist-non-react-statics|prop-types|use-sync-external-store)\//,
              },
              {
                // Shared by the Apps section and its lazily loaded document editor only: left alone, Rolldown keeps it
                // in the section's chunk and the editor's chunk imports that lazy chunk statically (spec 008, T011).
                name: 'file-text',
                test: /src\/shared\/lib\/fileText\.ts$/,
              },
              {
                // Spec 013: the words for reference problems, used by the content page and the document editor.
                name: 'reference-issues',
                test: /src\/features\/apps\/model\/referenceIssues\.ts$/,
              },
              {
                // Icons the schema builder (Apps section) and the document editor (rjsf) both use: the same problem as
                // above, so they get a lazy chunk of their own (spec 013, T016).
                name: 'list-icons',
                test: /node_modules\/@mui\/icons-material\/(esm\/)?(Add|DeleteOutlined|ArrowUpward|ArrowDownward)\.m?js$/,
              },
            ],
          },
        },
      },
    },
  }
})

import { navItemsFor } from '@/features/auth'
import type { SessionUser } from '@/shared/api'

type Schedule = (task: () => void) => void

export interface PrefetchDeps {
  readonly schedule: Schedule
  /** Where the built files are served from (`/` or the app's base path); `null` when not running a build. */
  readonly assetBase: () => string | null
  readonly loadManifest: (url: string) => Promise<unknown>
  readonly head: HTMLElement
}

/** Runs `task` when the browser is idle (or soon, where `requestIdleCallback` is missing). */
const whenIdle: Schedule = (task) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => task(), { timeout: 5000 })
  else window.setTimeout(task, 1000)
}

/** The base path of the built files, read from the entry script (`<base>assets/index-….js`). */
function builtAssetBase(): string | null {
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/"]')?.getAttribute('src')
  return src ? src.slice(0, src.indexOf('assets/')) : null
}

const browserDeps: PrefetchDeps = {
  schedule: whenIdle,
  assetBase: builtAssetBase,
  loadManifest: (url) => fetch(url).then((response) => (response.ok ? response.json() : {})),
  head: document.head,
}

function filesFor(manifest: unknown, key: string): string[] {
  if (typeof manifest !== 'object' || manifest === null || !(key in manifest)) return []
  const files: unknown = Reflect.get(manifest, key)
  return Array.isArray(files) ? files.filter((f): f is string => typeof f === 'string') : []
}

/**
 * Hints the browser to download code the person will likely need next, once it is idle (spec 004, T041, T049):
 * `<link rel="prefetch">` for each built file of each key, listed in `prefetch.json` (written by the build). It never
 * imports code: a failed `import()` stays failed for that URL until a reload, while a failed prefetch only leaves the
 * HTTP cache cold. Nothing happens without a build (development, tests) or a manifest.
 */
export function prefetch(keys: readonly string[], deps: PrefetchDeps = browserDeps): void {
  deps.schedule(() => {
    const base = deps.assetBase()
    if (base === null) return
    void deps
      .loadManifest(`${base}prefetch.json`)
      .then((manifest) => {
        const hinted = new Set([...deps.head.querySelectorAll('link[rel="prefetch"]')].map((l) => l.getAttribute('href')))
        for (const key of keys) {
          for (const file of filesFor(manifest, key)) {
            const href = `${base}${file}`
            if (hinted.has(href)) continue
            hinted.add(href)
            const link = document.createElement('link')
            link.rel = 'prefetch'
            link.href = href
            deps.head.append(link)
          }
        }
      })
      .catch(() => undefined)
  })
}

/** The confirmation dialog, then the sections in the person's side navigation. */
export function likelyNext(user: Pick<SessionUser, 'role' | 'canUseReviewAssignments'>): string[] {
  return ['confirm', ...navItemsFor(user).map((item) => item.path)]
}

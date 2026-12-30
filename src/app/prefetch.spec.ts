import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import * as loaders from './pages/sectionLoaders'
import { likelyNext, prefetch, type PrefetchDeps } from './prefetch'

jest.mock('./pages/sectionLoaders', () => ({
  loadLanguages: jest.fn(),
  loadInventory: jest.fn(),
  loadUpload: jest.fn(),
  loadPublish: jest.fn(),
  loadTokens: jest.fn(),
  loadUsers: jest.fn(),
}))

const MANIFEST = {
  confirm: ['assets/confirm-dialog-1.js', 'assets/Dialog-2.js'],
  '/languages': ['assets/languages-3.js', 'assets/Dialog-2.js'],
}

function env(overrides: Partial<PrefetchDeps> = {}) {
  let idle: (() => void) | undefined
  const head = document.createElement('div')
  return {
    head,
    runIdle: async () => {
      idle?.()
      await new Promise((resolve) => setTimeout(resolve, 0))
    },
    deps: {
      schedule: (task: () => void) => {
        idle = task
      },
      assetBase: () => '/cms/',
      loadManifest: (url: string) => (url === '/cms/prefetch.json' ? Promise.resolve(MANIFEST) : Promise.reject(new Error(url))),
      head,
      ...overrides,
    } satisfies PrefetchDeps,
  }
}

const hrefs = (head: Element) => [...head.querySelectorAll('link')].map((l) => `${l.getAttribute('rel') ?? ''} ${l.getAttribute('href') ?? ''}`)

describe('prefetching likely-next code while idle (spec 004, T041, T049)', () => {
  it('waits for idle time, then hints the browser with <link rel="prefetch"> for each chunk, once', async () => {
    const e = env()
    prefetch(['confirm', '/languages', '/missing'], e.deps)
    expect(hrefs(e.head)).toEqual([])
    await e.runIdle()
    expect(hrefs(e.head)).toEqual([
      'prefetch /cms/assets/confirm-dialog-1.js',
      'prefetch /cms/assets/Dialog-2.js',
      'prefetch /cms/assets/languages-3.js',
    ])
  })

  it('never imports code: a failed import() would stay failed until a reload (QA)', async () => {
    const e = env()
    prefetch(['confirm', '/languages', '/inventory', '/users'], e.deps)
    await e.runIdle()
    const sectionLoaders = Object.values(loaders).filter((value) => jest.isMockFunction(value))
    expect(sectionLoaders).toHaveLength(6)
    for (const load of sectionLoaders) expect(load).not.toHaveBeenCalled()
    const source = readFileSync(join(process.cwd(), 'src/app/prefetch.ts'), 'utf8')
    expect(source).not.toMatch(/\bimport\(\s*['"`]/) // no dynamic import of any module
    expect(source).not.toMatch(/sectionLoaders/)
  })

  it('does nothing when there is no manifest (development, tests) or no built entry script', async () => {
    const missing = env({ loadManifest: () => Promise.reject(new Error('404')) })
    prefetch(['confirm'], missing.deps)
    await missing.runIdle()
    expect(hrefs(missing.head)).toEqual([])

    const unbuilt = env({ assetBase: () => null })
    prefetch(['confirm'], unbuilt.deps)
    await unbuilt.runIdle()
    expect(hrefs(unbuilt.head)).toEqual([])
  })

  it('picks the confirmation dialog and the sections in the person’s navigation', () => {
    expect(likelyNext({ role: 'contributor', canUseReviewAssignments: true })).toEqual(['confirm', '/', '/languages', '/library', '/ui-text', '/review-assignments', '/activity-library', '/apps', '/inventory', '/upload', '/manifests', '/groups', '/publish', '/tokens'])
    expect(likelyNext({ role: 'admin' })).toContain('/users')
    // Git Issue 62: nor the code of pages the person doesn't have.
    expect(likelyNext({ role: 'admin' })).not.toContain('/review-assignments')
  })
})

import { SECTION_LOADERS } from './pages/sectionLoaders'
import { likelyNext, loadConfirmDialog, prefetch } from './prefetch'

describe('prefetching likely-next code while idle (spec 004, T041)', () => {
  it('waits for idle time, then starts every loader once', async () => {
    let idle: (() => void) | undefined
    const a = jest.fn(() => Promise.resolve('a'))
    const b = jest.fn(() => Promise.resolve('b'))
    prefetch([a, b], (task) => {
      idle = task
    })
    expect(a).not.toHaveBeenCalled()
    idle?.()
    await Promise.resolve()
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it('ignores a loader that fails: the real load later shows its own error screen', async () => {
    const failing = jest.fn(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module')))
    const ok = jest.fn(() => Promise.resolve('ok'))
    prefetch([failing, ok], (task) => task())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(failing).toHaveBeenCalledTimes(1)
    expect(ok).toHaveBeenCalledTimes(1)
  })

  it('picks the confirmation dialog and the sections in the person’s navigation', () => {
    const forContributor = likelyNext('contributor')
    expect(forContributor[0]).toBe(loadConfirmDialog)
    expect(forContributor).toContain(SECTION_LOADERS['/languages'])
    expect(forContributor).toContain(SECTION_LOADERS['/tokens'])
    expect(forContributor).not.toContain(SECTION_LOADERS['/users'])
    expect(likelyNext('admin')).toContain(SECTION_LOADERS['/users'])
  })
})

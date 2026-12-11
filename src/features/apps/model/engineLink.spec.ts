import { engineOptions, linkChange } from './engineLink'

const engine = (slug: string, title: string) => ({ slug, title })
const app = (id: string, name: string, engineSlug: string | null) => ({ id, name, engineSlug })

describe('engineOptions (spec 053, US2)', () => {
  it('lists every engine as "<title> (<slug>)", with the other app holding it', () => {
    const engines = [engine('ftm', 'Feed The Monster'), engine('sw', 'Sight Words'), engine('sr', 'Story Reader')]
    const apps = [app('a1', 'This app', 'ftm'), app('a2', 'Words app', 'sw'), app('a3', 'Free app', null)]
    expect(engineOptions(engines, apps, 'a1')).toEqual([
      // The app's own engine is not "held by another app".
      { slug: 'ftm', label: 'Feed The Monster (ftm)', heldBy: null },
      { slug: 'sw', label: 'Sight Words (sw)', heldBy: 'Words app' },
      { slug: 'sr', label: 'Story Reader (sr)', heldBy: null },
    ])
  })

  it('answers nothing without engines', () => {
    expect(engineOptions([], [app('a1', 'x', null)], 'a1')).toEqual([])
  })
})

describe('linkChange (spec 053, US2 and US3)', () => {
  it('is nothing when the pick is the current link', () => {
    expect(linkChange(null, null)).toEqual({ kind: 'none' })
    expect(linkChange('ftm', 'ftm')).toEqual({ kind: 'none' })
  })

  it('is a first link, a move or an unlink', () => {
    expect(linkChange(null, 'ftm')).toEqual({ kind: 'link', to: 'ftm' })
    expect(linkChange('ftm', 'sw')).toEqual({ kind: 'move', from: 'ftm', to: 'sw' })
    expect(linkChange('ftm', null)).toEqual({ kind: 'unlink', from: 'ftm' })
  })
})

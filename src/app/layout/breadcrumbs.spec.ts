import { breadcrumbFor } from './breadcrumbs'

describe('breadcrumbFor (spec 015, US2 scenario 5)', () => {
  it.each([
    ['/languages', ['Language library', 'Languages']],
    ['/languages/new', ['Language library', 'Languages']],
    ['/graphemes', ['Language library', 'Letters & sounds']],
    ['/words', ['Language library', 'Words']],
    ['/apps', ['Games', 'Game library']],
    ['/apps/40000000-0000-4000-8000-000000000001/edit', ['Games', 'Game library']],
    ['/inventory', ['Games', 'Content versions']],
    ['/upload', ['Games', 'Upload content']],
    ['/manifests', ['Release', 'Manifests']],
    ['/manifests/abc', ['Release', 'Manifests']],
    ['/publish', ['Release', 'Publish']],
    ['/tokens', ['Advanced', 'MCP & developer tools']],
    ['/users', ['Advanced', 'Users']],
  ])('%s shows %j', (path, crumbs) => {
    expect(breadcrumbFor(path)).toEqual(crumbs)
  })

  it('matches whole path segments, not prefixes of a name', () => {
    expect(breadcrumbFor('/wordsmith')).toEqual(['Not found'])
  })

  it('tolerates a trailing slash', () => {
    expect(breadcrumbFor('/words/')).toEqual(['Language library', 'Words'])
  })

  it.each(['/', '/nowhere', ''])('shows only "Not found" for the unknown path %j', (path) => {
    expect(breadcrumbFor(path)).toEqual(['Not found'])
  })
})

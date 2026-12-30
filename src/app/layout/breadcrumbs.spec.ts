import { breadcrumbFor } from './breadcrumbs'

const ON = { canUseReviewAssignments: true } as const

describe('breadcrumbFor (spec 015, US2 scenario 5)', () => {
  it.each([
    // Git Issue 111: Home is the only entry in its group, which has no label, so its crumb stands alone.
    ['/', ['Home']],
    ['/languages', ['Language library', 'Languages']],
    ['/languages/new', ['Language library', 'Languages']],
    ['/library', ['Language library', 'Library']],
    ['/ui-text', ['Language library', 'UI text']],
    // Git Issue 62: the review assignments and one of them.
    ['/review-assignments', ['Language library', 'Review assignments']],
    ['/review-assignments/11111111-2222-4333-8444-555555555555', ['Language library', 'Review assignments']],
    ['/activity-library', ['Games', 'Activity library']],
    ['/apps', ['Games', 'Game library']],
    ['/apps/40000000-0000-4000-8000-000000000001/edit', ['Games', 'Game library']],
    ['/inventory', ['Games', 'Content versions']],
    ['/upload', ['Games', 'Upload content']],
    // Git Issue 123: the manifests and one manifest.
    ['/manifests', ['Release', 'Manifests']],
    // Git Issue 65: the groups and one group.
    ['/groups', ['Release', 'Groups']],
    ['/groups/11111111-2222-4333-8444-555555555555', ['Release', 'Groups']],
    ['/manifests/11111111-2222-4333-8444-555555555555', ['Release', 'Manifests']],
    ['/publish', ['Release', 'Publish']],
    ['/tokens', ['Advanced', 'MCP & developer tools']],
    ['/users', ['Advanced', 'Users']],
  ])('%s shows %j', (path, crumbs) => {
    expect(breadcrumbFor(path, ON)).toEqual(crumbs)
  })

  it('matches whole path segments, not prefixes of a name', () => {
    expect(breadcrumbFor('/librarian', ON)).toEqual(['Not found'])
  })

  it('tolerates a trailing slash', () => {
    expect(breadcrumbFor('/library/', ON)).toEqual(['Language library', 'Library'])
  })

  it.each(['/nowhere', '//', ''])('shows only "Not found" for the unknown path %j', (path) => {
    expect(breadcrumbFor(path, ON)).toEqual(['Not found'])
  })

  it.each(['/review-assignments', '/review-assignments/11111111-2222-4333-8444-555555555555'])('shows only "Not found" for %s without the permission (Git Issue 62)', (path) => {
    expect(breadcrumbFor(path, {})).toEqual(['Not found'])
  })
})

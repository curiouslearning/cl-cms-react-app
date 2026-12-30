import { REVIEWER_ROLES, ROLES, type Role } from '@/shared/api'

import { canEdit, isAdmin, meets, NAV_GROUPS, navGroupsFor, navItemsFor, normalizeRole, roleLabel } from './permissions'

/** A person with `role` on a server whose review flow is on (Git Issue 62). */
const person = (role: Role) => ({ role, canUseReviewAssignments: true as const })

describe('permissions', () => {
  it('names each role in words, not its stored value (spec 077, US4)', () => {
    expect(ROLES.map(roleLabel)).toEqual(['Admin', 'User', 'Contributor', 'Asset reviewer', 'Game reviewer'])
  })

  it('treats unknown roles as contributor', () => {
    expect(normalizeRole('admin')).toBe('admin')
    expect(normalizeRole('superuser')).toBe('contributor')
    expect(normalizeRole(null)).toBe('contributor')
  })

  it('lets admins and users edit, but not contributors', () => {
    expect(canEdit('admin')).toBe(true)
    expect(canEdit('user')).toBe(true)
    expect(canEdit('contributor')).toBe(false)
  })

  it.each(REVIEWER_ROLES)('lets %s edit nothing and shows them no menu item (Git Issue 61)', (role) => {
    expect(normalizeRole(role)).toBe(role)
    expect(meets(role, 'editor')).toBe(false)
    expect(meets(role, 'admin')).toBe(false)
    expect(navItemsFor(person(role))).toEqual([])
  })

  it('reserves admin rights for admins', () => {
    expect(isAdmin('admin')).toBe(true)
    expect(isAdmin('user')).toBe(false)
    expect(meets('user', 'admin')).toBe(false)
    expect(meets('user', 'editor')).toBe(true)
  })

  it('shows Users and Audit log only to admins, under the labels a content editor knows (spec 015, R9)', () => {
    const labels = (role: Role) => navItemsFor(person(role)).map((i) => i.label)
    expect(labels('admin')).toEqual([
      'Home',
      'Languages',
      'Library',
      'UI text',
      'Review assignments',
      'Activity library',
      'Game library',
      'Content versions',
      'Upload content',
      'Manifests',
      'Groups',
      'Publish',
      'MCP & developer tools',
      'Users',
      'Audit log',
    ])
    expect(labels('user')).not.toContain('Users')
    expect(labels('user')).not.toContain('Audit log')
    expect(labels('contributor')).toHaveLength(13)
  })

  it.each(['admin', 'user', 'contributor'] as const)('leaves Review assignments, and only that, out for a %s without the permission (Git Issue 62)', (role) => {
    const paths = navItemsFor(person(role)).map((i) => i.path)
    expect(paths).toContain('/review-assignments')
    expect(navItemsFor({ role }).map((i) => i.path)).toEqual(paths.filter((path) => path !== '/review-assignments'))
  })
})

describe('the Release group (spec 023, US1, FR-001; Git Issue 123)', () => {
  it.each(['admin', 'user', 'contributor'] as const)('holds Manifests, Groups, then Publish for %s', (role) => {
    expect(navGroupsFor(person(role)).find((g) => g.id === 'release')?.items.map((i) => i.label)).toEqual(['Manifests', 'Groups', 'Publish'])
  })
})

describe('navigation groups (spec 015, US2 scenario 1, 2, 5)', () => {
  const view = (role: Role) =>
    navGroupsFor(person(role)).map((g) => [g.label, g.items.map((i) => i.label)] as const)

  it('declares the groups in a fixed order', () => {
    expect(NAV_GROUPS.map((g) => g.id)).toEqual(['home', 'language-library', 'games', 'release', 'advanced'])
    expect(NAV_GROUPS.map((g) => g.label)).toEqual(['Home', 'Language library', 'Games', 'Release', 'Advanced'])
    // Git Issue 111: the Home group shows no label; its one link says it.
    expect(NAV_GROUPS.filter((g) => g.labelled === false).map((g) => g.id)).toEqual(['home'])
    expect(NAV_GROUPS.filter((g) => g.collapsible).map((g) => g.id)).toEqual(['advanced'])
  })

  it('groups an admin\'s links', () => {
    expect(view('admin')).toEqual([
      ['Home', ['Home']],
      ['Language library', ['Languages', 'Library', 'UI text', 'Review assignments']],
      ['Games', ['Activity library', 'Game library', 'Content versions', 'Upload content']],
      ['Release', ['Manifests', 'Groups', 'Publish']],
      ['Advanced', ['MCP & developer tools', 'Users', 'Audit log']],
    ])
  })

  it('drops the admin links for a non-admin, and keeps the group while it still has a link', () => {
    expect(view('user')[4]).toEqual(['Advanced', ['MCP & developer tools']])
    expect(view('contributor')[4]).toEqual(['Advanced', ['MCP & developer tools']])
  })

  it.each(ROLES)('lists every link navItemsFor gives %s, once, and no group without links', (role) => {
    const grouped = navGroupsFor(person(role)).flatMap((g) => g.items.map((i) => i.path))
    expect([...grouped].sort()).toEqual(navItemsFor(person(role)).map((i) => i.path).sort())
    expect(navGroupsFor(person(role)).every((g) => g.items.length > 0)).toBe(true)
  })

  it('has no Review group, as no Review route exists', () => {
    expect(NAV_GROUPS.map((g) => g.label)).not.toContain('Review')
  })
})

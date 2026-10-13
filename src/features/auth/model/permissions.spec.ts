import { canEdit, isAdmin, meets, navItemsFor, normalizeRole } from './permissions'

describe('permissions', () => {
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

  it('reserves admin rights for admins', () => {
    expect(isAdmin('admin')).toBe(true)
    expect(isAdmin('user')).toBe(false)
    expect(meets('user', 'admin')).toBe(false)
    expect(meets('user', 'editor')).toBe(true)
  })

  it('shows User Management only to admins', () => {
    const labels = (role: Parameters<typeof navItemsFor>[0]) => navItemsFor(role).map((i) => i.label)
    expect(labels('admin')).toEqual(['Languages', 'Graphemes', 'Words', 'Inventory', 'Manifests', 'Upload', 'Publish', 'Apps', 'MCP tokens', 'User Management'])
    expect(labels('user')).not.toContain('User Management')
    expect(labels('contributor')).toHaveLength(9)
  })
})

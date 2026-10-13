import { ROLES, type Role } from '@/shared/api'

/** Unknown or missing roles are treated as the least-privileged role (FR-003). */
export function normalizeRole(role: string | null | undefined): Role {
  return ROLES.find((r) => r === role) ?? 'contributor'
}

/** Admins and users may modify content; contributors may only upload. */
export function canEdit(role: Role): boolean {
  switch (role) {
    case 'admin':
    case 'user':
      return true
    case 'contributor':
      return false
    default: {
      const exhaustive: never = role
      return exhaustive
    }
  }
}

export function isAdmin(role: Role): boolean {
  return role === 'admin'
}

export type Requirement = 'editor' | 'admin'

export function meets(role: Role, requirement: Requirement): boolean {
  return requirement === 'admin' ? isAdmin(role) : canEdit(role)
}

export interface NavItem {
  readonly label: string
  readonly path: string
  /** Minimum requirement to see the item; absent means every signed-in role. */
  readonly requires?: Requirement
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Languages', path: '/languages' },
  { label: 'Graphemes', path: '/graphemes' },
  { label: 'Words', path: '/words' },
  { label: 'Inventory', path: '/inventory' },
  { label: 'Manifests', path: '/manifests' },
  { label: 'Upload', path: '/upload' },
  { label: 'Publish', path: '/publish' },
  { label: 'Apps', path: '/apps' },
  { label: 'MCP tokens', path: '/tokens' },
  { label: 'User Management', path: '/users', requires: 'admin' },
]

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.requires || meets(role, item.requires))
}

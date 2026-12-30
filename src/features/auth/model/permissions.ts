import { isReviewer, ROLES, type Role, type SessionUser } from '@/shared/api'

/** Unknown or missing roles are treated as the least-privileged role (FR-003). */
export function normalizeRole(role: string | null | undefined): Role {
  return ROLES.find((r) => r === role) ?? 'contributor'
}

const ROLE_LABELS: Record<Role, string> = { admin: 'Admin', user: 'User', contributor: 'Contributor', 'asset-reviewer': 'Asset reviewer', 'game-reviewer': 'Game reviewer' }

/**
 * A role as people read it (spec 077, US4): the words the "Permission level" options on Users start with. The stored
 * values (`admin`, `user`, `contributor`, `asset-reviewer`, `game-reviewer`) stay as they are.
 */
export function roleLabel(role: Role): string {
  return ROLE_LABELS[role]
}

/**
 * Admins and users may change content. A contributor reads it and may reserve slugs on Upload content; signed in, they no
 * longer upload (Git Issue 83).
 */
export function canEdit(role: Role): boolean {
  switch (role) {
    case 'admin':
    case 'user':
      return true
    case 'contributor':
    case 'asset-reviewer':
    case 'game-reviewer':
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

/** The sidebar's sections, in order. A group with no visible link is not shown (spec 015, research R5). */
export type NavGroupId = 'home' | 'language-library' | 'games' | 'release' | 'advanced'

export interface NavItem {
  readonly label: string
  readonly path: string
  readonly group: NavGroupId
  /** Minimum requirement to see the item; absent means every staff role. */
  readonly requires?: Requirement
  /** The server's permission without which the section does not exist for the person (Git Issue 62). */
  readonly permission?: 'canUseReviewAssignments'
}

/** The permissions that decide which sections there are, as the session gives them. */
export type SectionPermissions = Pick<SessionUser, 'canUseReviewAssignments'>

export interface NavGroupDef {
  readonly id: NavGroupId
  readonly label: string
  /** A collapsible group is a disclosure, closed unless it holds the current page. */
  readonly collapsible: boolean
  /** False for a group that shows no label (Home, whose one link says it); absent means the label is shown. */
  readonly labelled?: false
}

export interface NavGroup extends NavGroupDef {
  readonly items: NavItem[]
}

export const NAV_GROUPS: readonly NavGroupDef[] = [
  // Git Issue 111 (R-51): Home sits above the groups, on its own, with no label.
  { id: 'home', label: 'Home', collapsible: false, labelled: false },
  { id: 'language-library', label: 'Language library', collapsible: false },
  { id: 'games', label: 'Games', collapsible: false },
  { id: 'release', label: 'Release', collapsible: false },
  { id: 'advanced', label: 'Advanced', collapsible: true },
]

/**
 * One label per section: the sidebar link, the breadcrumb and the page heading all use it (spec 015, research R9).
 * The order within a group is the order here.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', path: '/', group: 'home' },
  { label: 'Languages', path: '/languages', group: 'language-library' },
  { label: 'Library', path: '/library', group: 'language-library' },
  // Git Issue #43: the parent app's UI text.
  { label: 'UI text', path: '/ui-text', group: 'language-library' },
  // Git Issue 62 (R-65): who checks which letters, words and sentences, and by when. Only where the review flow is on.
  { label: 'Review assignments', path: '/review-assignments', group: 'language-library', permission: 'canUseReviewAssignments' },
  // Git Issue #46 (F6): every game in three tiers, read only.
  { label: 'Activity library', path: '/activity-library', group: 'games' },
  { label: 'Game library', path: '/apps', group: 'games' },
  { label: 'Content versions', path: '/inventory', group: 'games' },
  { label: 'Upload content', path: '/upload', group: 'games' },
  // Git Issue 123 (R-52, R-53): the manifests of the API's Git Issue 121 (the old curated pages went with spec 044).
  { label: 'Manifests', path: '/manifests', group: 'release' },
  // Git Issue 65 (R-64): which pilot or study gets which manifest.
  { label: 'Groups', path: '/groups', group: 'release' },
  { label: 'Publish', path: '/publish', group: 'release' },
  { label: 'MCP & developer tools', path: '/tokens', group: 'advanced' },
  { label: 'Users', path: '/users', group: 'advanced', requires: 'admin' },
  // Git Issue 171 (R-54): who changed what and when.
  { label: 'Audit log', path: '/audit-log', group: 'advanced', requires: 'admin' },
]

/** Whether the section exists for someone with these permissions, whatever their role. */
export function hasSection(item: NavItem, permissions: SectionPermissions): boolean {
  return item.permission === undefined || permissions[item.permission] === true
}

/** The sidebar's items for a person: none for a reviewer, who has one page and no sidebar (Git Issue 61). */
export function navItemsFor(user: Pick<SessionUser, 'role'> & SectionPermissions): NavItem[] {
  if (isReviewer(user.role)) return []
  return NAV_ITEMS.filter((item) => hasSection(item, user) && (!item.requires || meets(user.role, item.requires)))
}

/** The links a person may see, grouped for the sidebar; groups without a link are dropped. */
export function navGroupsFor(user: Pick<SessionUser, 'role'> & SectionPermissions): NavGroup[] {
  const items = navItemsFor(user)
  return NAV_GROUPS.map((group) => ({ ...group, items: items.filter((item) => item.group === group.id) })).filter(
    (group) => group.items.length > 0,
  )
}

import { NAV_GROUPS, NAV_ITEMS } from '@/features/auth'

/**
 * The crumbs for a path (spec 015, research R5): the section's group label, then its page label. The item is the
 * navigation entry whose path is the longest whole-segment prefix of `pathname`, so nested routes
 * (`/apps/:id/edit`) show the same two crumbs. A group with no label (Home, Git Issue 111) gives one crumb. An unknown
 * path shows only "Not found".
 */
export function breadcrumbFor(pathname: string): string[] {
  const path = pathname.replace(/\/+$/, '')
  if (pathname === '/') return ['Home']
  const item = NAV_ITEMS.filter((entry) => entry.path !== '/' && (path === entry.path || path.startsWith(`${entry.path}/`))).sort(
    (a, b) => b.path.length - a.path.length,
  )[0]
  if (!item) return ['Not found']
  const group = NAV_GROUPS.find((g) => g.id === item.group)
  return group ? [group.label, item.label] : [item.label]
}

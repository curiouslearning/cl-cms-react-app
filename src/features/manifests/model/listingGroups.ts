import { ApiError } from '@/shared/api'

export interface ListingGroup {
  readonly id: string
  readonly name: string
}

/**
 * Git Issue 65: the groups that list a manifest, when they are why its delete was refused (409 `MANIFEST_IN_GROUPS`,
 * `details.groups`); null for any other failure. A malformed group is left out.
 */
export function listingGroups(error: unknown): readonly ListingGroup[] | null {
  if (!(error instanceof ApiError) || error.code !== 'MANIFEST_IN_GROUPS') return null
  const { details } = error
  if (typeof details !== 'object' || details === null || !('groups' in details) || !Array.isArray(details.groups)) return []
  return (details.groups as unknown[]).flatMap((group) =>
    typeof group === 'object' && group !== null && 'id' in group && typeof group.id === 'string' && 'name' in group && typeof group.name === 'string'
      ? [{ id: group.id, name: group.name }]
      : [],
  )
}

import type { GameManifestSummary } from '@/shared/api'

export interface ManifestGroup {
  readonly label: 'Language manifests' | 'Other manifests'
  readonly items: readonly GameManifestSummary[]
}

/** Git Issue 116: the list panel's groups, language manifests first, each in the API's order; an empty group is left out. */
export function groupManifests(manifests: readonly GameManifestSummary[]): ManifestGroup[] {
  const groups: ManifestGroup[] = [
    { label: 'Language manifests', items: manifests.filter((m) => m.purpose === 'language') },
    { label: 'Other manifests', items: manifests.filter((m) => m.purpose !== 'language') },
  ]
  return groups.filter((g) => g.items.length > 0)
}

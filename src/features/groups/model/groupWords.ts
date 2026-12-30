import type { GameManifestSummary, Group } from '@/shared/api'

/** What a group gets, by how many languages have their own manifest. */
export function ownContentText(languages: number): string {
  if (languages === 0) return 'Normal content in every language'
  return `Own content in ${String(languages)} ${languages === 1 ? 'language' : 'languages'}`
}

/** The groups whose name or code holds `text`, whatever the case. */
export function matchingGroups(groups: readonly Group[], text: string): readonly Group[] {
  const wanted = text.trim().toLowerCase()
  return groups.filter((g) => g.name.toLowerCase().includes(wanted) || g.code.includes(wanted))
}

/** The manifests that can be given: no language manifest (that is the normal content) and none the group lists; by language, then name. */
export function givableManifests(manifests: readonly GameManifestSummary[], group: Pick<Group, 'manifests'>): readonly GameManifestSummary[] {
  return manifests
    .filter((m) => m.purpose !== 'language' && !group.manifests.some((given) => given.manifestId === m.id))
    .sort((a, b) => a.langCode.localeCompare(b.langCode, 'en') || a.name.localeCompare(b.name, 'en'))
}

import type { Group } from '@/shared/api'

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

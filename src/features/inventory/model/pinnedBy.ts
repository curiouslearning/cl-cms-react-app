import type { PinningManifest } from '@/shared/api'

/** How many manifests the badge names before "and <n> more" (Git Issue 148, decided on 2026-12-22). */
const NAMED = 3

/** "A", "A and B", "A, B and C". */
const listOf = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`)

/**
 * Git Issue 148: the Content versions badge of a version the manifests in `pinnedBy` pin (the API's order): the first
 * three names, then how many more, and every name in its tooltip (`allNamed` false when the text leaves some out);
 * null when no manifest pins it. A pin is not a promise that the version ships (a manifest in Development, an inactive
 * language or a game switched off ships nothing).
 */
export function pinnedByBadge(
  pinnedBy: readonly PinningManifest[],
): { readonly text: string; readonly title: string; readonly allNamed: boolean } | null {
  if (pinnedBy.length === 0) return null
  const names = pinnedBy.map((m) => m.name)
  const allNamed = names.length <= NAMED
  const named = allNamed ? listOf(names) : `${names.slice(0, NAMED).join(', ')} and ${String(names.length - NAMED)} more`
  return { text: `Pinned by ${named}`, title: `The manifests that pin this version: ${listOf(names)}`, allNamed }
}

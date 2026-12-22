import { REFERENCE_KINDS, type ChoiceNeeded, type LanguageVersionResult, type MatchedReference, type MissingReference, type ReferenceKind } from '@/shared/api'

/** A language version in words (Git Issue 55): what the target library fills and what it lacks. */

/** The most missing items listed; the counts stay complete. */
export const MAX_LISTED = 50

/** The reference picker's group names (`cmsRefs.ts`). */
const GROUPS: Readonly<Record<ReferenceKind, string>> = {
  grapheme: 'Graphemes',
  word: 'Words',
  sound: 'Sounds',
  syllable: 'Syllables',
  sentence: 'Sentences',
}

export function summaryLine(result: Pick<LanguageVersionResult, 'filled' | 'references'>, language: string): string {
  if (result.references === 0) return `The document has no library references: nothing to look up in ${language}.`
  return `${String(result.filled)} of ${String(result.references)} reference${result.references === 1 ? '' : 's'} found in ${language}.`
}

export function missingLine(missing: MissingReference): string {
  return `${missing.label ?? 'An item no longer in the library'} (at ${missing.path})`
}

export interface MissingGroup {
  readonly type: ReferenceKind
  readonly heading: string
  readonly items: readonly MissingReference[]
}

/** The missing items by type, in the reference kinds' order, at most {@link MAX_LISTED} listed in all. */
export function missingGroups(result: Pick<LanguageVersionResult, 'missing' | 'missingByType'>): { readonly groups: readonly MissingGroup[]; readonly more: number } {
  let room = MAX_LISTED
  const groups = REFERENCE_KINDS.filter((type) => result.missingByType[type] > 0).map((type) => {
    const items = result.missing.filter((m) => m.type === type).slice(0, Math.max(room, 0))
    room -= items.length
    return { type, heading: `${GROUPS[type]} (${String(result.missingByType[type])})`, items }
  })
  return { groups, more: Math.max(result.missing.length - MAX_LISTED, 0) }
}

/** One pairing to check: the source item, the target item, where, and whether it was chosen rather than matched. */
export function matchedLine(m: MatchedReference): string {
  const from = m.label ?? 'An item no longer in the library'
  const to = m.targetLabel ?? 'an item not in the library'
  return `${from} → ${to} (at ${m.path})${m.chosen ? ', chosen' : ''}`
}

/** A reference only a choice can fill: the source item, where, and the items it could be. */
export function choiceLine(c: ChoiceNeeded): string {
  return `${c.label} (at ${c.path}): ${c.candidates.map((x) => x.label).join(' or ')}`
}

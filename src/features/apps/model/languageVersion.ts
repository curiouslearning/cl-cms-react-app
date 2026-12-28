import { REFERENCE_KINDS, type ChoiceNeeded, type LanguageVersionChoice, type LanguageVersionResult, type MatchedReference, type MissingReference, type ReferenceKind } from '@/shared/api'

import { KIND_NAMES } from './contentFlags'

/** A language version in words (Git Issue 55): what the target library fills and what it lacks. */

/** The most distinct rows listed in one list; the counts stay complete. */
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

/** A count in words: "1 place", "18 places". */
const count = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`

/** One distinct item (or pairing) and every place in the document it is used; `text` ends with how many places. */
export interface PlacedRow {
  readonly key: string
  readonly text: string
  readonly places: readonly string[]
}

export interface PlacedGroup {
  readonly type: ReferenceKind
  /** "<Graphemes|Words|…> (<n> items, <m> places)", the counts complete however many rows are listed. */
  readonly heading: string
  readonly rows: readonly PlacedRow[]
}

/** Distinct rows by type, in the reference kinds' order, at most {@link MAX_LISTED} rows listed in all (but {@link choiceRows}). */
export interface Placed {
  readonly groups: readonly PlacedGroup[]
  /** Distinct rows in all, and places in all. */
  readonly items: number
  readonly places: number
  /** Distinct rows not listed. */
  readonly more: number
}

/**
 * The browser check of Git Issue 55: a document uses the same item in many places, so each distinct item is one row
 * (in the order it first appears) with its places, rather than one row per place.
 */
function placed<T extends { readonly type: ReferenceKind; readonly path: string }>(list: readonly T[], keyOf: (t: T) => string, textOf: (t: T) => string, max = MAX_LISTED): Placed {
  let room = max
  let items = 0
  const groups = REFERENCE_KINDS.flatMap((type) => {
    const rows = new Map<string, { text: string; places: string[] }>()
    for (const t of list.filter((x) => x.type === type)) {
      const key = keyOf(t)
      const row = rows.get(key) ?? { text: textOf(t), places: [] }
      row.places.push(t.path)
      rows.set(key, row)
    }
    if (rows.size === 0) return []
    items += rows.size
    const all = [...rows].map(([key, r]) => ({ key, text: `${r.text}, in ${count(r.places.length, 'place', 'places')}`, places: r.places }))
    const listed = all.slice(0, Math.max(room, 0))
    room -= listed.length
    const places = all.reduce((n, r) => n + r.places.length, 0)
    return [{ type, heading: `${GROUPS[type]} (${count(all.length, 'item', 'items')}, ${count(places, 'place', 'places')})`, rows: listed }]
  })
  return { groups, items, places: list.length, more: Math.max(items - max, 0) }
}

const GONE = 'An item no longer in the library'

/** The missing items, one row per distinct source item. */
export function missingRows(missing: readonly MissingReference[]): Placed {
  return placed(missing, (m) => m.sourceId, (m) => m.label ?? GONE)
}

/** Every pairing to check, one row per distinct source item, target item and way it was filled. */
export function pairingRows(matched: readonly MatchedReference[]): Placed {
  return placed(
    matched,
    (m) => `${m.sourceId}\u0000${m.targetId}\u0000${String(m.chosen)}`,
    (m) => `${m.label ?? GONE} → ${m.targetLabel ?? 'an item not in the library'}${m.chosen ? ', chosen' : ''}`,
  )
}

/** "Pairings to check (<n> pairings, <m> places)". */
export function pairingsSummary(rows: Pick<Placed, 'items' | 'places'>): string {
  return `Pairings to check (${count(rows.items, 'pairing', 'pairings')}, ${count(rows.places, 'place', 'places')})`
}

/** The references only a choice can fill, one row per distinct source item (its key), every one listed: each has a picker. */
export function choiceRows(needed: readonly ChoiceNeeded[]): Placed {
  return placed(needed, (c) => c.sourceId, (c) => c.label, Infinity)
}

type SourceItem = Pick<LanguageVersionChoice, 'type' | 'sourceId'>

/** Whether two references are to the same source item. */
export const sameItem = (a: SourceItem, b: SourceItem): boolean => a.type === b.type && a.sourceId === b.sourceId

/** The choices a new check still offers (Git Issue 170): the item still needs one, and the chosen item is still a candidate. */
export function keptChoices(choices: readonly LanguageVersionChoice[], needed: readonly ChoiceNeeded[]): readonly LanguageVersionChoice[] {
  return choices.filter((c) => needed.some((n) => sameItem(n, c) && n.candidates.some((x) => x.id === c.targetId)))
}

/** Each name, with its position after it when it is repeated: "c /k/ (1 of 2)". */
function numbered(names: readonly string[]): readonly string[] {
  return names.map((name, i) => {
    const same = names.filter((x) => x === name).length
    return same === 1 ? name : `${name} (${String(names.slice(0, i + 1).filter((x) => x === name).length)} of ${String(same)})`
  })
}

/** One distinct item that needs a choice: its select's name ("Word for bat") and options, no two of which read alike. */
export interface ChoiceItem extends SourceItem {
  readonly name: string
  readonly candidates: ChoiceNeeded['candidates']
}

export function choiceItems(needed: readonly ChoiceNeeded[]): readonly ChoiceItem[] {
  const distinct = needed.filter((n, i) => needed.findIndex((x) => sameItem(x, n)) === i)
  const names = numbered(distinct.map((n) => `${KIND_NAMES[n.type]} for ${n.label}`))
  return distinct.map((n, i) => {
    const labels = numbered(n.candidates.map((c) => c.label))
    return { type: n.type, sourceId: n.sourceId, name: names[i] ?? n.label, candidates: n.candidates.map((c, j) => ({ id: c.id, label: labels[j] ?? c.label })) }
  })
}

/** "Needs a choice (<n> items, <m> places)". */
export function choicesHeading(rows: Pick<Placed, 'items' | 'places'>): string {
  return `Needs a choice (${count(rows.items, 'item', 'items')}, ${count(rows.places, 'place', 'places')})`
}

/**
 * The new version's name to start with (browser check): the source's name with the source language's name, wherever
 * it is (any case), replaced by the target language's; else the source's name. Without either name, the source's.
 */
export function defaultVersionName(sourceName: string, from: string | undefined, to: string | undefined): string {
  if (!from || !to) return sourceName
  const at = sourceName.toLowerCase().indexOf(from.toLowerCase())
  return at === -1 ? sourceName : `${sourceName.slice(0, at)}${to}${sourceName.slice(at + from.length)}`
}

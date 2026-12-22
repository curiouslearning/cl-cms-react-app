import type { LanguageVersionResult, MissingReference } from '@/shared/api'

import { choiceLine, MAX_LISTED, matchedLine, missingGroups, missingLine, summaryLine } from './languageVersion'

const none = { grapheme: 0, word: 0, sound: 0, syllable: 0, sentence: 0 }
const result = (missing: readonly MissingReference[], references = 4): LanguageVersionResult => ({
  sourceContentId: 's',
  sourceVersionId: 'v',
  langCode: 'sw',
  name: 'Swahili',
  schemaRevision: 2,
  schemaVersion: '3.0.0',
  references,
  filled: references - missing.length,
  matched: [],
  missing,
  needsChoice: [],
  missingByType: { ...none, ...Object.fromEntries(['grapheme', 'word', 'sound', 'syllable', 'sentence'].map((k) => [k, missing.filter((m) => m.type === k).length])) },
  ready: missing.length === 0,
  dryRun: true,
  pendingDraft: null,
  supersededDraftId: null,
  content: null,
})
const m = (type: MissingReference['type'], label: string | null, n = 0): MissingReference => ({ path: `/Levels/${String(n)}`, type, sourceId: `id-${String(n)}`, label })

describe('a language version in words (Git Issue 55)', () => {
  it('says how many references the target library fills, or that there are none', () => {
    expect(summaryLine(result([m('grapheme', 'c')]), 'Swahili')).toBe('3 of 4 references found in Swahili.')
    expect(summaryLine(result([], 1), 'Swahili')).toBe('1 of 1 reference found in Swahili.')
    expect(summaryLine(result([], 0), 'Swahili')).toBe('The document has no library references: nothing to look up in Swahili.')
  })

  it('names a missing item by its source text and place, or as gone from the library', () => {
    expect(missingLine(m('sound', 'c /k/', 2))).toBe('c /k/ (at /Levels/2)')
    expect(missingLine(m('word', null, 1))).toBe('An item no longer in the library (at /Levels/1)')
  })

  it('groups the missing items by type in the reference kinds’ order, each with its full count', () => {
    const groups = missingGroups(result([m('sound', 'c /k/', 1), m('grapheme', 'c', 2), m('grapheme', 'x', 3)], 5))
    expect(groups.groups.map((g) => [g.type, g.heading, g.items.length])).toEqual([
      ['grapheme', 'Graphemes (2)', 2],
      ['sound', 'Sounds (1)', 1],
    ])
    expect(groups.more).toBe(0)
  })

  it(`lists at most ${String(MAX_LISTED)} items and counts the rest`, () => {
    const many = Array.from({ length: MAX_LISTED + 7 }, (_, i) => m('word', `w${String(i)}`, i))
    const groups = missingGroups(result(many, many.length))
    expect(groups.groups[0]?.heading).toBe(`Words (${String(MAX_LISTED + 7)})`)
    expect(groups.groups[0]?.items).toHaveLength(MAX_LISTED)
    expect(groups.more).toBe(7)
  })

  it('names each pairing by its source and target text and place, a chosen one marked (review)', () => {
    const pair = { path: '/Levels/0/Words/0', type: 'word' as const, sourceId: 's', targetId: 't', label: 'cat', targetLabel: 'paka', chosen: false }
    expect(matchedLine(pair)).toBe('cat → paka (at /Levels/0/Words/0)')
    expect(matchedLine({ ...pair, chosen: true })).toBe('cat → paka (at /Levels/0/Words/0), chosen')
    expect(matchedLine({ ...pair, label: null, targetLabel: null })).toBe('An item no longer in the library → an item not in the library (at /Levels/0/Words/0)')
  })

  it('names a reference that needs a choice with the items it could be (review)', () => {
    const candidates = [
      { id: 'a', label: 'popo' },
      { id: 'b', label: 'gongo' },
    ]
    expect(choiceLine({ path: '/Levels/0/Words/1', type: 'word', sourceId: 's', label: 'bat', candidates })).toBe('bat (at /Levels/0/Words/1): popo or gongo')
  })
})

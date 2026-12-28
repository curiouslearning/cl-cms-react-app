import type { ChoiceNeeded, LanguageVersionResult, MissingReference } from '@/shared/api'

import { choiceItems, choiceRows, choicesHeading, defaultVersionName, keptChoices, MAX_LISTED, missingRows, pairingRows, pairingsSummary, summaryLine } from './languageVersion'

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

  it('lists each distinct missing item once, with the places it is used, by type in the reference kinds’ order (browser check)', () => {
    const missing = [m('sound', 'c /k/', 1), m('grapheme', 'c', 2), m('grapheme', 'x', 3), m('grapheme', 'c', 4), { ...m('word', null, 5), sourceId: 'gone' }]
    // One library item per source id: the same letter in two places has one id.
    const rows = missingRows(missing.map((x) => (x.sourceId === 'gone' ? x : { ...x, sourceId: `${x.type}-${x.label ?? ''}` })))
    expect(rows.groups.map((g) => [g.type, g.heading, g.rows.map((r) => [r.text, r.places])])).toEqual([
      ['grapheme', 'Graphemes (2 items, 3 places)', [['c, in 2 places', ['/Levels/2', '/Levels/4']], ['x, in 1 place', ['/Levels/3']]]],
      ['word', 'Words (1 item, 1 place)', [['An item no longer in the library, in 1 place', ['/Levels/5']]]],
      ['sound', 'Sounds (1 item, 1 place)', [['c /k/, in 1 place', ['/Levels/1']]]],
    ])
    expect(rows).toMatchObject({ items: 4, places: 5, more: 0 })
  })

  it(`lists at most ${String(MAX_LISTED)} distinct rows and counts the rest, however many places they have`, () => {
    const many = Array.from({ length: MAX_LISTED + 7 }, (_, i) => [m('word', `w${String(i)}`, i), m('word', `w${String(i)}`, i + 1000)]).flat()
    const rows = missingRows(many.map((x) => ({ ...x, sourceId: `id-${x.label ?? ''}` })))
    expect(rows.groups[0]?.heading).toBe(`Words (${String(MAX_LISTED + 7)} items, ${String(2 * (MAX_LISTED + 7))} places)`)
    expect(rows.groups[0]?.rows).toHaveLength(MAX_LISTED)
    expect(rows.more).toBe(7)
  })

  it('lists each distinct pairing once with its places, a chosen one apart and marked (browser check)', () => {
    const pair = { path: '/a', type: 'grapheme' as const, sourceId: 's', targetId: 't', label: 'c', targetLabel: 'c', chosen: false }
    const rows = pairingRows([pair, { ...pair, path: '/b' }, { ...pair, path: '/c', chosen: true }, { ...pair, path: '/d', type: 'word', sourceId: 'w', targetId: 'v', label: null, targetLabel: null }])
    expect(rows.groups.map((g) => [g.heading, g.rows.map((r) => [r.text, r.places])])).toEqual([
      ['Graphemes (2 items, 3 places)', [['c → c, in 2 places', ['/a', '/b']], ['c → c, chosen, in 1 place', ['/c']]]],
      ['Words (1 item, 1 place)', [['An item no longer in the library → an item not in the library, in 1 place', ['/d']]]],
    ])
    expect(pairingsSummary(rows)).toBe('Pairings to check (3 pairings, 4 places)')
  })

  it('lists each distinct reference that needs a choice once with its places, every one however many (browser check, Git Issue 170)', () => {
    const candidates = [
      { id: 'a', label: 'popo' },
      { id: 'b', label: 'gongo' },
    ]
    const choice = { path: '/Levels/0/Words/1', type: 'word' as const, sourceId: 's', label: 'bat', candidates }
    const rows = choiceRows([choice, { ...choice, path: '/Levels/3/Words/0' }])
    expect(rows.groups.map((g) => [g.heading, g.rows.map((r) => [r.text, r.places])])).toEqual([
      ['Words (1 item, 2 places)', [['bat, in 2 places', ['/Levels/0/Words/1', '/Levels/3/Words/0']]]],
    ])
    expect(choicesHeading(rows)).toBe('Needs a choice (1 item, 2 places)')
    const many = choiceRows(Array.from({ length: MAX_LISTED + 7 }, (_, i) => ({ ...choice, sourceId: `s${String(i)}` })))
    expect(many.groups[0]?.rows).toHaveLength(MAX_LISTED + 7)
    expect(many.more).toBe(0)
  })

  it('names each item to choose for and its candidates, a repeated name with its position (Git Issue 170, review)', () => {
    const twice = [{ id: 'a', label: 'c /k/' }, { id: 'b', label: 'c /k/' }, { id: 'd', label: 'ch /k/' }]
    const needed: readonly ChoiceNeeded[] = [
      { path: '/a', type: 'sound', sourceId: 's1', label: 'c /k/', candidates: twice },
      { path: '/b', type: 'sound', sourceId: 's1', label: 'c /k/', candidates: twice },
      { path: '/c', type: 'sound', sourceId: 's2', label: 'c /k/', candidates: [{ id: 'a', label: 'c /k/' }] },
      { path: '/d', type: 'grapheme', sourceId: 'g', label: 'c', candidates: [{ id: 'x', label: 'c' }, { id: 'y', label: 'C' }] },
      { path: '/e', type: 'word', sourceId: 'w', label: 'c', candidates: [{ id: 'z', label: 'c' }] },
    ]
    expect(choiceItems(needed).map((i) => [i.sourceId, i.name, i.candidates.map((c) => c.label)])).toEqual([
      ['s1', 'Sound for c /k/ (1 of 2)', ['c /k/ (1 of 2)', 'c /k/ (2 of 2)', 'ch /k/']],
      ['s2', 'Sound for c /k/ (2 of 2)', ['c /k/']],
      ['g', 'Grapheme for c', ['c', 'C']],
      ['w', 'Word for c', ['c']],
    ])
  })

  it('keeps the choices whose item still needs one and whose chosen item is still offered (Git Issue 170)', () => {
    const needed: readonly ChoiceNeeded[] = [
      { path: '/a', type: 'word', sourceId: 's', label: 'bat', candidates: [{ id: 'a', label: 'popo' }] },
      { path: '/b', type: 'word', sourceId: 's', label: 'bat', candidates: [{ id: 'a', label: 'popo' }] },
    ]
    const kept = { type: 'word' as const, sourceId: 's', targetId: 'a' }
    expect(keptChoices([kept], needed)).toEqual([kept])
    expect(keptChoices([{ ...kept, targetId: 'gone' }, { ...kept, sourceId: 'matched-now' }, { ...kept, type: 'syllable' }], needed)).toEqual([])
  })

  it('names the new version after the target language where the source’s name names the source language (browser check)', () => {
    expect(defaultVersionName('English – ready for 3.0.0', 'English', 'Hindi')).toBe('Hindi – ready for 3.0.0')
    expect(defaultVersionName('Starter levels (english)', 'English', 'Haitian Creole')).toBe('Starter levels (Haitian Creole)')
    expect(defaultVersionName('Starter levels', 'English', 'Hindi')).toBe('Starter levels')
    expect(defaultVersionName('English – ready', undefined, 'Hindi')).toBe('English – ready')
    expect(defaultVersionName('English – ready', 'English', undefined)).toBe('English – ready')
  })
})

import type { UiText, UiTextState } from '@/shared/api'

import {
  count,
  noEnglishUiText,
  noUiText,
  parseStrings,
  placeholdersOf,
  readText,
  ROW_STATES,
  rowsOf,
  rowState,
  showOf,
  SOURCE_LANGUAGE,
  STATE_LABEL,
  STATE_TONE,
} from './uiText'

const T = '2026-12-10T00:00:00.000Z'
const text = (languageCode: string, uiKey: string, value: string, state: UiTextState | null = null): UiText => ({
  id: `${languageCode}:${uiKey}`,
  key: `${languageCode}.ui_text.${uiKey.replaceAll('.', '-').toLowerCase()}`,
  uiKey,
  languageCode,
  text: value,
  sourceText: languageCode === SOURCE_LANGUAGE ? null : 'x',
  state,
  approvedAt: null,
  approvedBy: null,
  hasAudio: false,
  createdAt: T,
  updatedAt: T,
})

describe('the empty texts by role (Git Issue 150, US7.2, review)', () => {
  it('tells an editor to import the English file, and a contributor that an editor imports it', () => {
    expect(noUiText(true)).toBe('No UI text yet. Import the parent app’s English file (en.json) to add its strings.')
    expect(noUiText(false)).toBe('No UI text yet. An editor imports the parent app’s English file (en.json) to add its strings.')
    expect(noEnglishUiText(true)).toBe('No English UI text yet. Choose English and import the parent app’s English file first.')
    expect(noEnglishUiText(false)).toBe('No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here.')
  })
})

describe('UI text rules (Git Issue #43)', () => {
  it('pairs each English string with its translation, in the English order', () => {
    const english = [text('en', 'common.cancel', 'Cancel'), text('en', 'parent.levelOf', 'Level {x} of {y}'), text('en', 'common.close', 'Close')]
    const french = [text('fr', 'common.close', 'Fermer', 'approved'), text('fr', 'common.cancel', 'Annuler', 'draft'), text('fr', 'gone.key', 'Parti', 'draft')]
    const rows = rowsOf(english, french)
    expect(rows.map((row) => [row.uiKey, row.english.text, row.own?.text ?? null])).toEqual([
      ['common.cancel', 'Cancel', 'Annuler'],
      ['parent.levelOf', 'Level {x} of {y}', null],
      ['common.close', 'Close', 'Fermer'],
    ])
    expect(rows.map(rowState)).toEqual(['draft', 'missing', 'approved'])
  })

  it('on the English page, pairs each string with itself', () => {
    const english = [text('en', 'common.cancel', 'Cancel')]
    expect(rowsOf(english, english)).toEqual([{ uiKey: 'common.cancel', english: english[0], own: english[0] }])
  })

  it('gives every state a label and a tone, so a chip never says it by colour alone', () => {
    expect(ROW_STATES.map((state) => STATE_LABEL[state])).toEqual(['Missing', 'Draft', 'Out of date', 'Approved'])
    expect(ROW_STATES.map((state) => STATE_TONE[state])).toEqual(['grey', 'amber', 'red', 'green'])
  })

  it('reads ?show= as one of the states, anything else as every string', () => {
    expect(ROW_STATES.map(showOf)).toEqual(ROW_STATES)
    expect([null, '', 'all', 'Draft', 'done'].map(showOf)).toEqual(['all', 'all', 'all', 'all', 'all'])
  })

  it('finds the placeholders the app fills in, each once, in order', () => {
    expect(placeholdersOf('Level {x} of {y}, {x} again')).toEqual(['{x}', '{y}'])
    expect(placeholdersOf(' of {goal} minutes')).toEqual(['{goal}'])
    expect(placeholdersOf('No {place holder} or { x } here')).toEqual([])
  })

  it('counts in words', () => {
    expect(count(0, 'string')).toBe('0 strings')
    expect(count(1, 'string')).toBe('1 string')
    expect(count(139, 'string')).toBe('139 strings')
  })

  it('reads the English file as keys and texts, keeping spaces and the file order', () => {
    const strings = parseStrings('{ "app.title": "Curious Reader", "parent.ofGoalMin": " of {goal} minutes", "2": "Two" }')
    expect(strings).toEqual({ 'app.title': 'Curious Reader', 'parent.ofGoalMin': ' of {goal} minutes', 2: 'Two' })
    expect(strings['parent.ofGoalMin']).toBe(' of {goal} minutes')
  })

  it.each([
    ['text that is not JSON', 'Cancel', 'This file isn’t JSON. Choose the app’s en.json.'],
    ['a JSON list', '["Cancel"]', 'This file isn’t a list of keys and texts like the app’s en.json.'],
    ['a JSON string', '"Cancel"', 'This file isn’t a list of keys and texts like the app’s en.json.'],
    ['null', 'null', 'This file isn’t a list of keys and texts like the app’s en.json.'],
  ])('refuses %s, saying what to choose', (_, json, message) => {
    expect(() => parseStrings(json)).toThrow(message)
  })

  it('reads a chosen file’s text as it is', async () => {
    await expect(readText(new File(['{ "a": " b " }'], 'en.json', { type: 'application/json' }))).resolves.toBe('{ "a": " b " }')
  })
})

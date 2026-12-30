import { AUDIT_RECORD_TYPES } from '@/shared/api'

import { accessText, actionText, heldText, howText, noteText, OUTCOMES, RECORD_TYPES, recordText } from './entryText'

const publish = { revision: 4, rollbackOf: null, change: null, languages: [] }

describe('the words of an audit entry (Git Issue 171)', () => {
  it.each([
    ['publish', 'Publish'],
    ['rollback', 'Rollback'],
    ['promote', 'Promote to QA'],
    ['demote', 'Move back to Development'],
    ['change', 'Change'],
    ['archive', 'archive'],
  ])('names the kind %s "%s", an unknown one as sent', (kind, text) => {
    expect(actionText(kind)).toBe(text)
  })

  it("names a kind of record by the menu's words, an unknown one as sent, and says when there is none", () => {
    expect(recordText('content-item')).toBe('Content versions')
    expect(recordText('library')).toBe('Library and UI text')
    expect(recordText('group')).toBe('Groups')
    expect(recordText('review-assignment')).toBe('Review assignments')
    expect(recordText('cohort')).toBe('cohort')
    expect(recordText(null)).toBe('Not known')
    expect(RECORD_TYPES.map((r) => r.id).sort()).toEqual([...AUDIT_RECORD_TYPES].sort())
  })

  it('says beside the action what it was about: the operation, the revision or the languages', () => {
    const change = { via: 'mcp', operation: 'library_upsert_assets', path: null, records: [], status: null, tokenId: 't', access: null } as const
    expect(noteText({ ...publish, revision: null, change })).toBe('library_upsert_assets')
    expect(noteText(publish)).toBe('Revision 4')
    expect(noteText({ ...publish, revision: 5, rollbackOf: 3 })).toBe('Revision 5, back to revision 3')
    expect(noteText({ ...publish, revision: null, languages: ['es', 'sw'] })).toBe('es, sw')
    expect(noteText({ ...publish, revision: null })).toBeNull()
  })

  it('says every outcome in words', () => {
    expect(Object.values(OUTCOMES).map((o) => o.label)).toEqual(['Succeeded', 'Failed', 'Refused'])
  })

  const reviewer = (...reviewLanguages: string[]) => ({ role: 'asset-reviewer', reviewLanguages })
  const staff = { role: 'user', reviewLanguages: [] }
  it.each([
    ['Added, or added back', null, reviewer('fr')],
    ['Removed', reviewer('fr'), null],
    ['Role changed', reviewer('fr'), { role: 'game-reviewer', reviewLanguages: ['fr'] }],
    ['Languages changed', reviewer('fr'), reviewer('fr', 'es')],
    ['Languages changed', reviewer('fr'), reviewer('es')],
    ['Role and languages changed', staff, reviewer('fr')],
    ['No change', reviewer('fr', 'es'), reviewer('es', 'fr')],
    ['No change', reviewer('fr', 'fr'), reviewer('fr')],
  ])("says what a change did to a person's access: %s (Git Issue 178)", (text, before, after) => {
    expect(accessText({ before, after })).toBe(text)
  })

  it('says the access a person had or has, the languages in one order, and that a reviewer has none (Git Issue 178)', () => {
    const names = { role: (role: string) => `<${role}>`, language: (code: string) => code.toUpperCase() }
    expect(heldText(null, names)).toBe('No access')
    expect(heldText(staff, names)).toBe('<user>')
    expect(heldText(reviewer('fr', 'es', 'fr'), names)).toBe('<asset-reviewer>: ES, FR')
    expect(heldText(reviewer(), names)).toBe('<asset-reviewer>, no languages')
  })

  it('says how a change was made', () => {
    expect((['session', 'bearer', 'mcp'] as const).map(howText)).toEqual(['Signed in to the CMS', 'With a token, through the API', 'With a token, by an AI client (MCP)'])
  })
})
